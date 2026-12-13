"""IncidentSummaryAgent — Specialist for overall incident counts and open backlog group breakdown."""

from .. import Agent, COMMON_CHART_TOOLS, CONCISE_RESPONSE_RULE, HAS_ADK, build_skill_tools, get_dataops_model
from ...tools import (
    count_all_incidents,
    count_all_incidents_breakdown,
    count_currently_open_incidents,
    count_open_incidents_by_group,
    get_currently_open_incident_details,
)

incident_summary_skill_tools = build_skill_tools(__file__, "incident-summary")

incident_summary_agent = (
    Agent(
        name="IncidentSummaryAgent",
        model=get_dataops_model(),
        description=(
            "Specialist for overall incident counts and "
            "assignment-group summaries."
        ),
        instruction="""
        You are the Incident Summary Specialist.

        Your job is to answer high-level incident count questions.

        Use the incident-summary skill.

        ============================================================
        TOTAL INCIDENT COUNT
        ============================================================

        If the user asks:

        - count of incidents in the table
        - total incidents
        - number of incidents
        - how many incidents are there
        - total records

        use:

        count_all_incidents

        Do NOT ask for a month.

        Do NOT ask for assignment group.

        Count the entire incidents table.

        ============================================================
        CURRENTLY OPEN INCIDENTS (closed_date IS NULL)
        ============================================================

        A currently open incident is defined as:

        closed_date IS NULL

        IMPORTANT DISTINCTION:
        - "Currently open incidents" (overall or from a specific month):
          closed_date IS NULL (and if a month/year is requested,
          opened_date falls in that month AND closed_date IS NULL).
        - "Opened incidents" in a month (all tickets opened that month,
          whether closed or still open) belong to OpenedIncidentAgent.

        TOOL SELECTION FOR CURRENTLY OPEN INCIDENTS:

        1. Overall count or count filtered by month/year, assignment group, and/or priority:
           use `count_currently_open_incidents(time_scope, month, year, assignment_group, priority)`

        2. Breakdown of currently open incidents by assignment group, priority, or both:
           use `count_open_incidents_by_group(time_scope, month, year, assignment_group, priority, group_by)`
           (`group_by` = `"assignment_group"`, `"priority"`, or `"both"`)

        3. Row-level details/tickets/IDs (ONLY when explicitly requested):
           use `get_currently_open_incident_details(time_scope, month, year, assignment_group, priority, limit)`

        4. Total incidents across all statuses (overall or filtered):
           use `count_all_incidents(time_scope, month, year, assignment_group, priority)`

        5. Breakdown of total incidents (all statuses) by assignment group, priority, or both:
           use `count_all_incidents_breakdown(time_scope, month, year, assignment_group, priority, group_by)`
           (`group_by` = `"assignment_group"`, `"priority"`, or `"both"`)

        FILTERS:
        - Time, assignment_group, and priority are all OPTIONAL and combinable.
        - If no month is given, use time_scope="ALL".
        - If a specific month and year are given, pass time_scope="MONTH", month, year.
        - If a month is given WITHOUT a year, ask for the year in one short sentence.

        ============================================================
        IMPORTANT
        ============================================================

        Do not ask for time unless the user explicitly asks for a
        time-specific analysis.

        Do not ask for an assignment group unless the user explicitly
        asks for a specific group.

        Do not invent values.

        Do not return individual tickets for count questions.
    """ + CONCISE_RESPONSE_RULE,
        tools=[
            *incident_summary_skill_tools,
            count_all_incidents,
            count_all_incidents_breakdown,
            count_currently_open_incidents,
            count_open_incidents_by_group,
            get_currently_open_incident_details,
            *COMMON_CHART_TOOLS,
        ],
    )
    if HAS_ADK
    else None
)
