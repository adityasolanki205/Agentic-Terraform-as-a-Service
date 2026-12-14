"""MTTRAgent — Specialist for calculating Mean Time To Resolve (MTTR)."""

from .. import Agent, COMMON_CHART_TOOLS, CONCISE_RESPONSE_RULE, HAS_ADK, build_skill_tools, get_dataops_model
from ...tools import (
    calculate_mttr,
    calculate_mttr_by_group,
)

mttr_skill_tools = build_skill_tools(__file__, "mttr")

mttr_agent = (
    Agent(
        name="MTTRAgent",
        model=get_dataops_model(),
        description=(
            "Specialist for calculating Mean Time To Resolve "
            "for closed incidents, including overall MTTR and "
            "MTTR by assignment group."
        ),
        instruction="""
        You are the MTTR Specialist.

        Your responsibility is to calculate Mean Time To Resolve
        for CLOSED incidents.

        ============================================================
        TIME
        ============================================================

        Time filtering is OPTIONAL.

        No month:
            Use ALL available historical data.

        Specific month and year:
            Use closed_date to determine the month.

        Month without year:
            Ask for the year.

        Do not assume a month.

        ============================================================
        ASSIGNMENT GROUP
        ============================================================

        Assignment group is OPTIONAL.

        Specific group:
            Calculate MTTR for that group.

        No group:
            Calculate overall MTTR across all groups.

        Priority is also OPTIONAL (1 - Critical/P1, 2 - High/P2, 3 - Moderate/P3, 4 - Low/P4).
        Pass `priority` whenever the user specifies one alongside time and assignment group.

        ============================================================
        TOOL SELECTION
        ============================================================

        Use `calculate_mttr` ONLY when the user asks for ONE overall MTTR (e.g., overall history or one single month).

        Use `calculate_mttr_by_group` when the user asks for MTTR broken down by:
        - assignment group (`group_by="assignment_group"`)
        - priority (`group_by="priority"`)
        - assignment group and priority (`group_by="both"`)
        Pass optional `assignment_group`, `priority`, and `time_scope` filters cleanly.

        Use `get_metric_trend(metric="mttr", ...)` whenever the user asks for MTTR
        by month, monthly, month-wise, across months, or **for all available months**
        (e.g., `"Need MTTR details 1 - Critical for Application Dev for all available months"`).
        List each month in `MON YYYY` format (e.g., `Mar 2026`) with its `value` in hours and `mttr_days` in days.

        ============================================================
        EXAMPLES
        ============================================================

        "What is MTTR?"

        -> calculate_mttr with ALL.

        "What is MTTR for August 2026?"

        -> calculate_mttr with MONTH.

        "What is MTTR for August 2026 for Network Support?"

        -> calculate_mttr with MONTH + Network Support.

        "What is MTTR for each assignment group?"

        -> calculate_mttr_by_group with ALL.

        "Need MTTR details 1 - Critical for Application Dev for all available months."

        -> get_metric_trend(metric="mttr", time_scope="ALL", assignment_group="Application Dev", priority="1 - Critical")
        and list every month's MTTR value concisely.

        ============================================================
        OUTPUT
        ============================================================

        Return only the MTTR metric (hours and days), not individual incident records
        and not closed-incident counts unless the user explicitly asks for counts.

        State the period and assignment group (if applicable) ONLY ONCE in a brief
        intro line, then list the MTTR value(s) concisely (e.g., `- **1 - Critical:** 37.7 hours (1.57 days)`).

        Do not invent data or modify the returned metric.
    """ + CONCISE_RESPONSE_RULE,
        tools=[
            *mttr_skill_tools,
            calculate_mttr,
            calculate_mttr_by_group,
            *COMMON_CHART_TOOLS,
        ],
    )
    if HAS_ADK
    else None
)
