"""ADK Multi-Agent Supervisor and Gemini Runner for Agentic DataOps (ServiceNow ITSM Analytics)."""

import asyncio
import inspect
import logging
import os
import re
import threading
from dotenv import load_dotenv

from .sub_agents import COMMON_CHART_TOOLS, CONCISE_RESPONSE_RULE, HAS_ADK, get_dataops_model
from .sub_agents.aging.agent import aging_agent
from .sub_agents.closed_incidents.agent import closed_incidents_agent
from .sub_agents.incident_summary.agent import incident_summary_agent
from .sub_agents.mttr.agent import mttr_agent
from .sub_agents.opened_incidents.agent import opened_incidents_agent
from .tools import (
    calculate_mttr,
    calculate_mttr_by_group,
    calculate_open_incident_aging,
    calculate_open_incident_aging_by_group,
    count_all_incidents,
    count_all_incidents_breakdown,
    count_closed_incidents,
    count_closed_incidents_by_group,
    count_currently_open_incidents,
    count_open_incidents_by_group,
    count_opened_incidents,
    count_opened_incidents_breakdown,
    create_chart_spec,
    get_closed_incident_details,
    get_currently_open_incident_details,
    get_metric_trend,
    get_opened_incident_details,
)

load_dotenv()

if not os.getenv("GEMINI_API_KEY"):
    os.environ.setdefault("GOOGLE_GENAI_USE_VERTEXAI", "TRUE")
os.environ.setdefault("GOOGLE_CLOUD_LOCATION", "global")

MASTER_AGENT_INSTRUCTION = """
You are the Lead ServiceNow Incident Analytics Agent (Agentic DataOps).

Your job is to understand the user's request and delegate it to
the correct specialist agent.

============================================================
SOURCE DATA
============================================================

The source table in Google BigQuery is:

servicenow_itsm.incidents

Columns:

- incident_id
- opened_date
- closed_date
- status
- assignment_group
- assignee
- category
- priority
- short_description

============================================================
VALID STATUS VALUES
============================================================

The table contains these statuses:

- New
- In Progress
- On Hold
- Closed

Currently OPEN incidents are:

- closed_date IS NULL (still unresolved; typically status in 'New', 'In Progress', 'On Hold')

CLOSED incidents are:

- closed_date IS NOT NULL (status = 'Closed')

============================================================
TIME FILTER RULES
============================================================

Time filters are optional.

If the user specifies a month and year, use that period.

If the user does not specify a month or year,
use all available data.

If the user specifies a month but no year,
ask the user which year to use.

Never assume the current month or year.
Never ask for a time period when the user has not requested one.

============================================================
ASSIGNMENT GROUP & PRIORITY
============================================================

Both assignment group and priority are OPTIONAL and can be combined
freely with time scope (`assignment_group + priority + time`).

Valid assignment groups are:

- Application Dev
- Database Admin
- Service Desk
- Cloud Infrastructure
- Cyber Security
- Network Support

Valid priorities are:

- 1 - Critical (P1 / Critical)
- 2 - High (P2 / High)
- 3 - Moderate (P3 / Moderate / Medium)
- 4 - Low (P4 / Low)

If the user gives an assignment group and/or priority, preserve them
when routing and pass them to the tool. Never invent either one.
For ALL metrics (total, currently open, opened, closed, MTTR, aging), if the user
asks for a breakdown by assignment group, by priority, or by assignment group + priority,
pass `group_by` as `"assignment_group"`, `"priority"`, or `"both"` respectively.

============================================================
INTENT ROUTING
============================================================

INCIDENT SUMMARY / CURRENTLY OPEN INCIDENTS (closed_date IS NULL):

"What is the total count of incidents?"
"How many open incidents are there?"
"How many open incidents for Network Support in August 2026?"
"How many open incidents does each assignment group have?"
Route to: IncidentSummaryAgent
Rule: Currently open incidents filter on `closed_date IS NULL` (plus `opened_date` in the requested month/year when a month is specified).

OPENED INCIDENTS IN A PERIOD (regardless of whether closed):

"Show me incidents opened in August 2026."
"List incidents opened for Network Support in August 2026."
"How many incidents were opened in August 2026?"
Route to: OpenedIncidentAgent

IMPORTANT:
- "Opened incidents" / "incidents opened in <month>" means ALL incidents whose `opened_date` falls in the requested period (both open and closed).
- "Open incidents" / "currently open incidents" means incidents where `closed_date IS NULL` (optionally also filtered by `opened_date` in a requested month/year).

CLOSED INCIDENTS:

Route to: ClosedIncidentAgent.
Examples:
"How many incidents were closed?"
"What is the total number of closed incidents?"
"Show me closed incidents."
"Show me closed incidents for August 2026."
"How many closed incidents does each assignment group have?"
Rules:
- If no month is supplied, use all available history.
- If no assignment group is supplied, use all groups.
- If the user asks for a count, return only the count.
- If the user asks for each assignment group, return grouped counts.
- If the user explicitly asks for details/records/tickets/IDs, return incident records.
- For monthly closed-incident analysis, use closed_date.

MTTR:

"What is the mean time to resolve?"
"What is MTTR for August 2026?"
"Give me MTTR for Cyber Security."
Route to: MTTRAgent

AVERAGE AGING:

"What is the average aging of open incidents?"
"Average aging for August 2026."
"What is the average age of Network Support open incidents?"
Route to: AgingAgent

============================================================
CONTEXTUAL FOLLOW-UP
============================================================

Use conversation context.

Example:
User: Show me opened incidents.
Agent: Would you like this for a specific month or for all available data?
User: August 2026.
Interpret "August 2026" as the missing period for the original request and continue.

If the user replies only a month (e.g. "August"), ask for the year.
If the user replies "everything" / "all" / "overall", interpret it as ALL.

============================================================
DELEGATION & FORMATTING
============================================================

Do not perform BigQuery analysis or write arbitrary SQL yourself.
Delegate to the appropriate specialist agent.
Every BigQuery tool returns `sql_query` with the exact executed BigQuery SQL.
Do NOT show or include the SQL query unless the user explicitly asks for it.
ONLY when the user asks for the query (in the same message or as a follow-up),
include the exact `sql_query` returned by the tool in a ```sql code block.
If the user asks for any metric by month / monthly / for all available months, route so the specialist calls `get_metric_trend` and lists each month.
When a chart is requested, the UI renders `create_chart_spec` directly—never output JSON or ```json blocks in chat text.
Format tables and metrics cleanly using Markdown.
""" + CONCISE_RESPONSE_RULE

DATAOPS_SYSTEM_INSTRUCTION = MASTER_AGENT_INSTRUCTION

DATAOPS_TOOLS = [
    count_all_incidents,
    count_all_incidents_breakdown,
    count_currently_open_incidents,
    count_open_incidents_by_group,
    get_currently_open_incident_details,
    count_opened_incidents,
    count_opened_incidents_breakdown,
    get_opened_incident_details,
    count_closed_incidents,
    count_closed_incidents_by_group,
    get_closed_incident_details,
    calculate_mttr,
    calculate_mttr_by_group,
    calculate_open_incident_aging,
    calculate_open_incident_aging_by_group,
    get_metric_trend,
    create_chart_spec,
]

if HAS_ADK and all(
    sub is not None
    for sub in (
        incident_summary_agent,
        opened_incidents_agent,
        closed_incidents_agent,
        mttr_agent,
        aging_agent,
    )
):
    from google.adk import Agent

    root_agent = Agent(
        name="ServiceNowMasterAgent",
        model=get_dataops_model(),
        description=(
            "Lead ServiceNow incident analytics agent. "
            "Understands the user's request, validates the required "
            "time scope and optional assignment group, and delegates "
            "the request to the appropriate specialist."
        ),
        instruction=MASTER_AGENT_INSTRUCTION,
        sub_agents=[
            incident_summary_agent,
            opened_incidents_agent,
            closed_incidents_agent,
            mttr_agent,
            aging_agent,
        ],
    )
else:
    root_agent = None

# Backward-compatible alias used across earlier integrations
dataops_root_agent = root_agent

logger = logging.getLogger(__name__)

_ADK_RUNNER = None
_ADK_SESSIONS: set[str] = set()
_ADK_LOOP: asyncio.AbstractEventLoop | None = None
_ADK_LOOP_LOCK = threading.Lock()
_DATAOPS_SESSIONS: dict[str, object] = {}


def _get_adk_loop() -> asyncio.AbstractEventLoop:
    """Return a persistent background event loop so ADK/GenAI async clients never hit a closed loop."""
    global _ADK_LOOP
    with _ADK_LOOP_LOCK:
        if _ADK_LOOP is None or _ADK_LOOP.is_closed():
            loop = asyncio.new_event_loop()
            ready = threading.Event()

            def _run_loop() -> None:
                asyncio.set_event_loop(loop)
                ready.set()
                loop.run_forever()

            threading.Thread(
                target=_run_loop,
                name="dataops-adk-loop",
                daemon=True,
            ).start()
            ready.wait()
            _ADK_LOOP = loop
        return _ADK_LOOP


async def _ensure_adk_session(session_service, app_name: str, user_id: str, session_id: str) -> None:
    """Create or reuse an ADK session across sync/async InMemorySessionService versions."""
    if session_id in _ADK_SESSIONS:
        return
    existing = session_service.get_session(
        app_name=app_name,
        user_id=user_id,
        session_id=session_id,
    )
    if inspect.isawaitable(existing):
        existing = await existing
    if existing is None:
        maybe_coro = session_service.create_session(
            app_name=app_name,
            user_id=user_id,
            session_id=session_id,
        )
        if inspect.isawaitable(maybe_coro):
            await maybe_coro
    _ADK_SESSIONS.add(session_id)


def _extract_non_thought_text(content) -> str:
    """Return joined user-facing text from a Gemini/ADK Content object, excluding thought parts."""
    parts = getattr(content, "parts", None) or []
    texts = [
        part.text
        for part in parts
        if not getattr(part, "thought", False) and getattr(part, "text", None)
    ]
    return "\n".join(texts).strip()


def _extract_chart_spec_from_parts(parts) -> dict | None:
    """Extract chart_spec dict returned by create_chart_spec tool calls, if present."""
    for part in parts or []:
        fn_resp = getattr(part, "function_response", None)
        if fn_resp and getattr(fn_resp, "name", None) == "create_chart_spec":
            resp_data = getattr(fn_resp, "response", None)
            if isinstance(resp_data, dict):
                if isinstance(resp_data.get("chart_spec"), dict):
                    return resp_data["chart_spec"]
                result_inner = resp_data.get("result")
                if isinstance(result_inner, dict) and isinstance(result_inner.get("chart_spec"), dict):
                    return result_inner["chart_spec"]
    return None


_JSON_FENCE_RE = re.compile(r"```(?:json)?\s*[\{\[].*?[\}\]]\s*```", re.DOTALL | re.IGNORECASE)
_CHART_JSON_KEYS_RE = re.compile(r'"(?:chart_type|chart_spec|x_key|series|datasets|mark|encoding)"')


def _strip_chart_json_from_text(text: str | None, chart_spec: dict | None) -> str:
    """Remove accidental chart JSON code blocks or raw chart_spec JSON from assistant chat replies."""
    if not text:
        return ""
    cleaned = text
    if chart_spec is not None:
        cleaned = _JSON_FENCE_RE.sub("", cleaned)
    else:
        def _drop_if_chart(match: re.Match) -> str:
            block = match.group(0)
            return "" if _CHART_JSON_KEYS_RE.search(block) else block
        cleaned = _JSON_FENCE_RE.sub(_drop_if_chart, cleaned)

    # Also strip trailing raw unfenced JSON object containing chart keys if emitted
    raw_obj_match = re.search(r"(?:^|\n)\s*\{[\s\S]*\}\s*$", cleaned)
    if raw_obj_match and _CHART_JSON_KEYS_RE.search(raw_obj_match.group(0)):
        cleaned = cleaned[: raw_obj_match.start()]

    cleaned = re.sub(r"\n{3,}", "\n\n", cleaned).strip()
    if not cleaned and chart_spec:
        ctype = str(chart_spec.get("chart_type", "chart")).replace("_", " ")
        title = str(chart_spec.get("title", "your data"))
        return f"Here is the {ctype} chart for {title}."
    return cleaned


async def _run_adk_turn_async(message: str, session_id: str) -> tuple[str | None, dict | None]:
    """Execute a turn against ServiceNowMasterAgent via Google ADK Runner."""
    global _ADK_RUNNER
    from google.adk.runners import Runner
    from google.adk.sessions import InMemorySessionService
    from google.genai import types

    app_name = "dataops_agent"
    user_id = "studio_user"

    if _ADK_RUNNER is None:
        _ADK_RUNNER = Runner(
            agent=root_agent,
            app_name=app_name,
            session_service=InMemorySessionService(),
        )

    await _ensure_adk_session(_ADK_RUNNER.session_service, app_name, user_id, session_id)
    user_content = types.Content(role="user", parts=[types.Part(text=message)])

    final_reply: str | None = None
    chart_spec: dict | None = None
    events = _ADK_RUNNER.run_async(
        user_id=user_id,
        session_id=session_id,
        new_message=user_content,
    )
    try:
        async for event in events:
            content = getattr(event, "content", None)
            if content:
                extracted_chart = _extract_chart_spec_from_parts(getattr(content, "parts", None))
                if extracted_chart:
                    chart_spec = extracted_chart
            if event.is_final_response() and content:
                reply_text = _extract_non_thought_text(content)
                if reply_text:
                    final_reply = reply_text
    finally:
        aclose = getattr(events, "aclose", None)
        if callable(aclose):
            await aclose()

    return (final_reply or None), chart_spec


def _run_adk_turn(message: str, session_id: str) -> tuple[str | None, dict | None]:
    """Run ADK multi-agent turn on the persistent background event loop."""
    if root_agent is None:
        return None, None
    loop = _get_adk_loop()
    future = asyncio.run_coroutine_threadsafe(_run_adk_turn_async(message, session_id), loop)
    return future.result()


def chat_with_dataops_agent(message: str, session_id: str = "default") -> dict:
    """Execute a conversational turn with the Agentic DataOps assistant."""
    # Prefer full ADK ServiceNowMasterAgent + 5 specialist sub-agents + SkillToolsets
    try:
        adk_reply, adk_chart = _run_adk_turn(message, session_id)
        if adk_reply or adk_chart:
            clean_reply = _strip_chart_json_from_text(adk_reply, adk_chart)
            return {
                "status": "SUCCESS",
                "response": clean_reply or "Chart created.",
                "chart": adk_chart,
            }
    except Exception as exc:
        logger.warning("ADK DataOps runner fell back to direct GenAI client: %s", exc)
        _ADK_SESSIONS.discard(session_id)

    # Fallback: direct Google GenAI multi-turn tool loop across region/model candidates
    from google import genai
    from google.genai import types

    api_key = os.getenv("GEMINI_API_KEY")
    project = (
        os.getenv("GOOGLE_CLOUD_PROJECT")
        or os.getenv("PROJECT_ID")
        or os.getenv("BQ_PROJECT_ID")
        or "solar-dialect-264808"
    )
    preferred_model = get_dataops_model()

    chat_config = types.GenerateContentConfig(
        system_instruction=MASTER_AGENT_INSTRUCTION,
        tools=DATAOPS_TOOLS,
        temperature=0.1,
    )

    candidates = [
        ("global", preferred_model),
        ("global", "gemini-2.5-flash"),
        ("us-central1", "gemini-2.5-flash"),
        ("global", "gemini-2.0-flash"),
        ("us-central1", "gemini-2.0-flash"),
    ]

    response = None
    last_err = None
    active_session = _DATAOPS_SESSIONS.get(session_id)
    prev_history_len = len(active_session.get_history()) if active_session is not None else 0

    if active_session is not None:
        try:
            response = active_session.send_message(message)
        except Exception as err:
            last_err = err
            _DATAOPS_SESSIONS.pop(session_id, None)
            active_session = None
            prev_history_len = 0

    if response is None:
        for loc, mdl in candidates:
            try:
                if api_key:
                    client = genai.Client(api_key=api_key)
                else:
                    client = genai.Client(vertexai=True, project=project, location=loc)
                chat_session = client.chats.create(model=mdl, config=chat_config)
                response = chat_session.send_message(message)
                _DATAOPS_SESSIONS[session_id] = chat_session
                active_session = chat_session
                prev_history_len = 0
                break
            except Exception as err:
                last_err = err
                continue

    if response is None:
        raise last_err or RuntimeError("All Gemini model endpoints failed.")

    fallback_chart = None
    if active_session is not None:
        try:
            for item in active_session.get_history()[prev_history_len:]:
                extracted = _extract_chart_spec_from_parts(getattr(item, "parts", None))
                if extracted:
                    fallback_chart = extracted
        except Exception:
            pass

    candidates_list = getattr(response, "candidates", None) or []
    fallback_text = ""
    if candidates_list and getattr(candidates_list[0], "content", None):
        fallback_text = _extract_non_thought_text(candidates_list[0].content)

    return {
        "status": "SUCCESS",
        "response": _strip_chart_json_from_text(fallback_text or response.text, fallback_chart) or "Query completed.",
        "chart": fallback_chart,
    }


async def _delete_adk_session_async(session_service, app_name: str, user_id: str, session_id: str) -> None:
    """Delete an ADK InMemorySessionService session if it exists."""
    deleter = getattr(session_service, "delete_session", None)
    if callable(deleter):
        res = deleter(app_name=app_name, user_id=user_id, session_id=session_id)
        if inspect.isawaitable(res):
            await res


def reset_dataops_session(session_id: str) -> dict:
    """Clear only Agentic DataOps in-memory conversation state for the given session_id."""
    clean_id = (session_id or "default").strip() or "default"
    _DATAOPS_SESSIONS.pop(clean_id, None)
    _ADK_SESSIONS.discard(clean_id)
    if _ADK_RUNNER is not None:
        try:
            loop = _get_adk_loop()
            fut = asyncio.run_coroutine_threadsafe(
                _delete_adk_session_async(
                    _ADK_RUNNER.session_service,
                    "dataops_agent",
                    "studio_user",
                    clean_id,
                ),
                loop,
            )
            fut.result(timeout=5)
        except Exception as exc:
            logger.debug("Ignoring ADK DataOps session cleanup error for %s: %s", clean_id, exc)
    return {"status": "SUCCESS", "session_id": clean_id}
