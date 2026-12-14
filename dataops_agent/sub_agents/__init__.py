"""Modular specialist sub-agents and ADK skill loaders for Agentic DataOps."""

import os
from pathlib import Path

from ..tools import create_chart_spec, get_metric_trend

COMMON_CHART_TOOLS = [get_metric_trend, create_chart_spec]

try:
    from google.adk import Agent
    from google.adk.skills import load_skill_from_dir
    from google.adk.tools import skill_toolset
    HAS_ADK = True
except ImportError:
    Agent = None
    load_skill_from_dir = None
    skill_toolset = None
    HAS_ADK = False


def get_dataops_model() -> str:
    """Return the configured Gemini model identifier for DataOps agents."""
    return os.getenv("DATAOPS_MODEL", os.getenv("TAAS_MODEL", "gemini-3.5-flash-lite"))


def build_skill_tools(agent_file: str, skill_name: str) -> list:
    """Load an ADK SkillToolset from a specialist's skills/<skill_name> directory."""
    if not HAS_ADK or load_skill_from_dir is None or skill_toolset is None:
        return []
    try:
        skill = load_skill_from_dir(Path(agent_file).parent / "skills" / skill_name)
        return [skill_toolset.SkillToolset(skills=[skill])]
    except Exception:
        return []


CONCISE_RESPONSE_RULE = (
    "\n\nOPTIONAL PRIORITY FILTER & BREAKDOWNS:\n"
    "Priority is OPTIONAL on all tools (combine freely with assignment_group and time_scope). "
    "Valid priorities are '1 - Critical' (P1 / Critical), '2 - High' (P2 / High), "
    "'3 - Moderate' (P3 / Moderate / Medium), and '4 - Low' (P4 / Low). "
    "If the user specifies a priority, pass `priority` to the tool; if not mentioned, omit it "
    "and do not ask for priority.\n"
    "For ANY metric breakdown requested by assignment group, by priority, or by both "
    "(assignment group + priority), use the specialist's breakdown tool with "
    "`group_by='assignment_group'`, `group_by='priority'`, or `group_by='both'` in ONE tool call "
    "(and combine with optional `assignment_group`, `priority`, and `time_scope` filters as needed).\n\n"
    "RESPONSE STYLE & SQL TRANSPARENCY:\n"
    "Respond in a natural, conversational chat style — direct, simple, and concise. "
    "Never narrate internal reasoning, system rules, definitions, or routing steps. "
    "When asking for a missing detail (such as the year for a month), "
    "ask in one brief sentence.\n"
    "State the shared scope (period and assignment group, if applicable) ONLY ONCE at the top "
    "— NEVER repeat Period or Group on every item in a breakdown. "
    "Show ONLY the metric or count the user asked for (for example, omit closed/open incident "
    "counts when only MTTR or aging was asked).\n"
    "Every BigQuery tool returns the exact executed BigQuery SQL in 'sql_query'. "
    "Do NOT show or include any SQL query in your response unless the user "
    "explicitly asks for the query or SQL (e.g., 'show query', 'give me the SQL', "
    "'what query was used'). "
    "ONLY when the user explicitly asks for the query or SQL (in the same request or as a follow-up), "
    "give the brief conversational answer first and then place the exact 'sql_query' "
    "returned by the tool inside a ```sql code block without altering or inventing SQL.\n\n"
    "TRENDS, MONTHLY DETAILS & INTERACTIVE CHARTS (ALL METRICS):\n"
    "- Whenever the user asks for a metric **by month**, **monthly**, **month-wise**, **across months**, "
    "**for all months**, or **for all available months** (with any optional `assignment_group` or `priority`), "
    "you MUST call `get_metric_trend` (NOT a single-aggregate tool) and list EVERY returned month concisely "
    "in `MON YYYY` format (e.g., `- **Mar 2026:** ...`, with `hours (mttr_days days)` for MTTR). Never collapse a monthly request into one overall total.\n"
    "- Every specialist has `get_metric_trend` and `create_chart_spec` (`chart_type`: 'bar', 'stacked_bar', 'line', or 'pie').\n"
    "- Do NOT suggest, recommend, or proactively offer charts in your text response unless the user "
    "explicitly asks for a chart.\n"
    "- NEVER call `create_chart_spec` until the user explicitly requests or selects a chart type.\n"
    "- When the user asks for or selects a chart type (`bar`, `stacked_bar`, `line`, or `pie`), "
    "call `create_chart_spec` immediately (passing `dimension='trend'` if the context is monthly/across months, "
    "or `'trend_by_group'`/`'trend_by_priority'` if split by dimension). "
    "The UI renders the chart directly from `create_chart_spec` — NEVER output JSON, `chart_spec`, or a ```json code block "
    "in your text response; just give a brief 1-sentence confirmation."
)
