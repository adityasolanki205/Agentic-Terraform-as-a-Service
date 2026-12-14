---
name: mttr
description: Calculate Mean Time To Resolve for closed incidents with optional time and assignment-group filtering.
---

# MTTR Skill

## Purpose

Calculate Mean Time To Resolve (MTTR) for closed incidents.

## Closed Incident Definition

A closed incident has:

status = 'Closed'

Only closed incidents are included.

## MTTR Definition

For each eligible incident:

resolution time = closed_date - opened_date

MTTR is the average resolution time.

The calculation should preserve timestamp precision.

## Time Filter

Time is OPTIONAL.

If the user provides month and year:

Use closed_date to determine the month.

If the user does not provide a month:

Use ALL available historical data.

Do not ask for a month.

If the user gives a month without a year:

Ask for the year.

## Assignment Group

Assignment group is OPTIONAL.

If a specific assignment group is provided:

Calculate MTTR for that group.

If no group is provided:

Calculate overall MTTR across all groups.

Do not invent assignment groups.

## Priority

Priority is OPTIONAL (`1 - Critical`, `2 - High`, `3 - Moderate`, `4 - Low`, or shorthand P1-P4) and can be combined with time and assignment group.

## Overall MTTR

Use the overall MTTR capability when the user asks:

- What is MTTR?
- What is the mean time to resolve?
- What is our average resolution time?
- What is MTTR for August 2026?
- What is MTTR for Network Support?

## MTTR Breakdown (Assignment Group, Priority, or Both)

Use `calculate_mttr_by_group` with `group_by` whenever the user asks for MTTR broken down by:
- assignment group (`group_by="assignment_group"`)
- priority (`group_by="priority"`)
- assignment group and priority (`group_by="both"`)
Combine freely with optional `time_scope`, `assignment_group`, and `priority` filters.

## Monthly MTTR Breakdown ("for all available months" / "by month")

Whenever the user asks for MTTR **by month**, **monthly**, **across months**, or **for all available months**, use `get_metric_trend(metric="mttr", ...)` (not `calculate_mttr`) and list each month in `MON YYYY` format (e.g., `Mar 2026`) with hours and days concisely.

## Examples

"What is MTTR?"

Means:

- all closed incidents
- all available history
- all groups

"What is MTTR for August 2026?"

Means:

- status = Closed
- closed_date in August 2026
- all groups

"What is MTTR for August 2026 for Network Support?"

Means:

- status = Closed
- closed_date in August 2026
- assignment_group = Network Support

"What is MTTR for each assignment group?"

Means:

- status = Closed
- all available history
- group by assignment_group

## Output

MTTR is a metric.

Do not return individual incident records or closed-incident counts
unless the user explicitly requests them.

State the period and assignment group (if applicable) ONLY ONCE at the top,
then give the MTTR in hours and days concisely.

Do not invent values.
