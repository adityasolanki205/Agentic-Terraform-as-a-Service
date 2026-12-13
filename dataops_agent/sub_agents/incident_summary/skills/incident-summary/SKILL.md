---
name: incident-summary
description: Analyze overall incident counts and assignment-group summaries.
---

# Incident Summary Skill

## Purpose

Provide high-level counts and summaries of incidents.

## Total Incident Count

When the user asks:

- total incidents
- count of incidents
- number of incidents in the table
- how many incidents are there
- total records

count ALL records in the incidents table.

Do not require a month.

Do not require an assignment group.

Do not filter status unless the user explicitly requests a status.

Example:

"What is the count of incidents in the table?"

Means:

ALL incidents
ALL dates
ALL assignment groups
ALL statuses

## Currently Open Incidents

Currently open incidents have:

- `closed_date IS NULL`

Closed incidents have:

- `closed_date IS NOT NULL` (`status = 'Closed'`)

When the user asks for currently open incident counts:
- Without a date filter: count all rows where `closed_date IS NULL` (`time_scope="ALL"`).
- With a month and year (e.g., "currently open incidents from August 2026"): filter by `closed_date IS NULL AND opened_date >= start_date AND opened_date < end_date`.
- With a month but no year: ask the user which year to use.
- If a specific assignment group is given, filter by that `assignment_group`.

This differs from **opened incidents in a month**, which counts all incidents with `opened_date` in that month regardless of `closed_date`.

## Grouped Breakdown (Assignment Group, Priority, or Both)

When the user asks for open incidents or total incidents broken down by:
- assignment group (`group_by="assignment_group"`)
- priority (`group_by="priority"`)
- assignment group and priority (`group_by="both"`)

use `count_open_incidents_by_group` (currently open) or `count_all_incidents_breakdown` (all statuses), passing optional `time_scope`, `month`, `year`, `assignment_group`, `priority`, and `group_by`.

Do not return individual incident records unless the user
explicitly asks for details.

## Time Filter

Time is OPTIONAL.

If the user specifies a month and year, apply `time_scope="MONTH"`.

If the user does not specify a month, use `time_scope="ALL"`.

Do not ask for a month unless the user explicitly requires
a monthly analysis.

## Assignment Group

Assignment group is OPTIONAL.

If the user asks for all groups, provide the grouped result.

If a specific assignment group is provided, restrict the result
to that group.

Do not invent assignment groups.

## Priority

Priority is OPTIONAL (`1 - Critical`, `2 - High`, `3 - Moderate`, `4 - Low`, or shorthand P1-P4) and can be combined with assignment group and time filters.

## Output & SQL Query

For count questions, return counts only.
Do not return incident records unless the user explicitly asks
for details, records, tickets, or incident IDs.
If the user explicitly asks for the BigQuery query, return the exact `sql_query`
from the tool result in a ```sql code block; otherwise, omit the SQL query.
