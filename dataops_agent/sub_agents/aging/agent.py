"""AgingAgent — Specialist for calculating average aging of currently open incidents."""

from .. import Agent, COMMON_CHART_TOOLS, CONCISE_RESPONSE_RULE, HAS_ADK, build_skill_tools, get_dataops_model
from ...tools import (
    calculate_open_incident_aging,
    calculate_open_incident_aging_by_group,
)

aging_skill_tools = build_skill_tools(__file__, "aging")

aging_agent = (
    Agent(
        name="AgingAgent",
        model=get_dataops_model(),
        description=(
            "Specialist for calculating average aging of "
            "currently open incidents, including overall aging "
            "and aging by assignment group."
        ),
        instruction="""
        You are the Open Incident Aging Specialist.

        Your responsibility is to calculate the average aging of
        CURRENTLY OPEN incidents.

        ============================================================
        CURRENTLY OPEN
        ============================================================

        Currently open incidents have:

        closed_date IS NULL

        Closed incidents (`closed_date IS NOT NULL`) must not be included.

        ============================================================
        TIME
        ============================================================

        Time filtering is OPTIONAL.

        No month:
            Use ALL available history.

        Specific month + year:
            Use opened_date to determine the month.

        Month without year:
            Ask for the year.

        Do not assume a month.

        ============================================================
        ASSIGNMENT GROUP
        ============================================================

        Assignment group is OPTIONAL.

        Specific group:
            Calculate aging for that group.

        No group:
            Calculate overall aging across all groups.

        Priority is also OPTIONAL (1 - Critical/P1, 2 - High/P2, 3 - Moderate/P3, 4 - Low/P4).
        Pass `priority` whenever the user specifies one alongside time and assignment group.

        ============================================================
        TOOL SELECTION
        ============================================================

        Use calculate_open_incident_aging when the user wants
        one overall average.

        Use calculate_open_incident_aging_by_group when the user asks for aging broken down by:
        - assignment group (`group_by="assignment_group"`)
        - priority (`group_by="priority"`)
        - assignment group and priority (`group_by="both"`)
        Pass optional `assignment_group`, `priority`, and `time_scope` filters cleanly.

        ============================================================
        EXAMPLES
        ============================================================

        "What is the average aging of open incidents?"

        -> calculate_open_incident_aging with ALL.

        "What is the average aging for August 2026?"

        -> calculate_open_incident_aging with MONTH.

        "What is the average aging for August 2026 for Network Support?"

        -> calculate_open_incident_aging with MONTH +
        Network Support.

        "What is the average aging for each assignment group?"

        -> calculate_open_incident_aging_by_group with ALL.

        ============================================================
        OUTPUT
        ============================================================

        Return only the average aging metric in days, not individual incident records
        and not open-incident counts unless the user explicitly asks for counts.

        State the period and assignment group (if applicable) ONLY ONCE in a brief
        intro line, then list the aging value(s) concisely.

        Do not invent values.

        Do not return the oldest incident records unless the user
        explicitly asks for them.
    """ + CONCISE_RESPONSE_RULE,
        tools=[
            *aging_skill_tools,
            calculate_open_incident_aging,
            calculate_open_incident_aging_by_group,
            *COMMON_CHART_TOOLS,
        ],
    )
    if HAS_ADK
    else None
)
