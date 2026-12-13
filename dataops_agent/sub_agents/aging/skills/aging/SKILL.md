---
name: aging
description: Calculate average aging of currently open incidents with optional time and assignment-group filters.
---

# Aging Skill

## Purpose

Calculate the average aging of currently open incidents.

## Currently Open Definition

Currently open incidents have:

- `closed_date IS NULL`

Closed incidents (`closed_date IS NOT NULL`) are excluded.

## Aging Definition

For each currently open incident:

aging = CURRENT_TIMESTAMP() - opened_date

Average aging is the average of the eligible incident ages.

## Time Filter

Time is OPTIONAL.

If the user supplies month and year:

Use opened_date to determine the month.

If no month is supplied:

Use ALL available history.

Do not ask for a month.

If the month is supplied without a year:

Ask for the year.

## Assignment Group

Assignment group is OPTIONAL.

If a specific assignment group is supplied:

Calculate average aging for that group.

If no group is supplied:

Calculate overall average aging across all groups.

Do not invent assignment groups.

## Priority

Priority is OPTIONAL (`1 - Critical`, `2 - High`, `3 - Moderate`, `4 - Low`, or shorthand P1-P4) and can be combined with time and assignment group.

## Overall Aging

Use the overall aging capability when the user asks:

- What is the average aging?
- What is the average age of open incidents?
- What is the average aging of open incidents?
- What is the average aging for August 2026?
- What is the average aging for Network Support?

## Aging Breakdown (Assignment Group, Priority, or Both)

Use `calculate_open_incident_aging_by_group` with `group_by` whenever the user asks for average aging broken down by:
- assignment group (`group_by="assignment_group"`)
- priority (`group_by="priority"`)
- assignment group and priority (`group_by="both"`)
Combine freely with optional `time_scope`, `assignment_group`, and `priority` filters.

## Examples

"What is the average aging of open incidents?"

Means:

- status in New, In Progress, On Hold
- all available history
- all assignment groups

"What is the average aging for August 2026?"

Means:

- currently open statuses
- opened_date in August 2026
- all groups

"What is the average aging for August 2026 for Network Support?"

Means:

- currently open statuses
- opened_date in August 2026
- assignment_group = Network Support

"What is the average aging for each assignment group?"

Means:

- currently open statuses
- all available history
- group by assignment_group

## Output

Return only the average aging in days.

Do not return individual incident records or open-incident counts
unless the user explicitly requests them.

State the period and assignment group (if applicable) ONLY ONCE at the top.

Do not invent values.
