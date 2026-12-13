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
    "TRENDS & INTERACTIVE CHARTS (ALL METRICS):\n"
    "- Every specialist has `get_metric_trend` (monthly time-series for any metric, optionally split by "
    "`assignment_group` or `priority`) and `create_chart_spec` (`chart_type`: 'bar', 'stacked_bar', 'line', or 'pie').\n"
    "- Whenever you return a multi-item breakdown or monthly trend AND the user has NOT yet confirmed a chart, "
    "briefly suggest the most relevant chart type in 1 short sentence:\n"
    "  * Monthly/time trend -> recommend **Line chart** (or **Stacked Bar** if split by group/priority)\n"
    "  * Single-dimension breakdown (by assignment group OR priority) -> recommend **Bar chart** (or **Pie chart** for count distribution)\n"
    "  * Two-dimension breakdown (assignment group + priority, or monthly + split) -> recommend **Stacked Bar chart**\n"
    "  Ask the user to confirm or pick any of: **Bar**, **Stacked Bar**, **Line**, or **Pie**.\n"
    "- NEVER call `create_chart_spec` until the user explicitly confirms or names the chart type.\n"
    "- User confirmation is FINAL: once the user confirms (e.g. 'yes', 'go ahead') or picks a chart type "
    "(even if different from your suggestion), call `create_chart_spec` immediately with the exact `chart_type` "
    "confirmed by the user."
)
