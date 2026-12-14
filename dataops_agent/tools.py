"""Parameterized BigQuery tools for Agentic DataOps (ServiceNow Incident Analytics).

Ported directly from Agentic_DataOps with strict anti-SQL-injection parameterization
via BigQuery QueryJobConfig. Every tool returns the exact executable BigQuery SQL
in `sql_query` so users can inspect or run the query directly.
"""

import os
import re
from datetime import datetime, timezone
from dotenv import load_dotenv
from google.cloud import bigquery

load_dotenv()


def _get_bq_config() -> tuple[str, str, str]:
    project_id = (
        os.getenv("BQ_PROJECT_ID")
        or os.getenv("GOOGLE_CLOUD_PROJECT")
        or os.getenv("PROJECT_ID")
        or "solar-dialect-264808"
    )
    dataset_id = os.getenv("BQ_DATASET_ID", "servicenow_itsm")
    table_id = os.getenv("BQ_TABLE_ID", "incidents")
    return project_id, dataset_id, table_id


def _sql_literal(value, param_type: str) -> str:
    """Format a scalar BigQuery parameter value as a Standard SQL literal."""
    if value is None:
        return "NULL"
    ptype = (param_type or "").upper()
    if ptype == "TIMESTAMP":
        if isinstance(value, datetime):
            ts = value.astimezone(timezone.utc).strftime("%Y-%m-%d %H:%M:%S+00:00")
        else:
            ts = str(value)
        return f"TIMESTAMP '{ts}'"
    if ptype in {"INT64", "FLOAT64", "NUMERIC", "BIGNUMERIC"}:
        return str(value)
    if ptype == "BOOL":
        return "TRUE" if value else "FALSE"
    escaped = str(value).replace("\\", "\\\\").replace("'", "\\'")
    return f"'{escaped}'"


_SQL_TOP_CLAUSES = ("SELECT", "FROM", "WHERE", "GROUP BY", "ORDER BY", "LIMIT")


def _render_bigquery_sql(query: str, parameters: list | None = None) -> str:
    """Render parameterized BigQuery SQL into a clean, copy-pasteable Standard SQL query."""
    lines: list[str] = []
    for raw in query.splitlines():
        stripped = raw.strip()
        if not stripped:
            continue
        if stripped.upper().startswith(_SQL_TOP_CLAUSES):
            lines.append(stripped)
        else:
            lines.append(f"  {stripped}")
    rendered = "\n".join(lines)
    for param in parameters or []:
        name = getattr(param, "name", None)
        if not name:
            continue
        if hasattr(param, "values"):
            elem_type = getattr(param, "array_type", "STRING")
            items = ", ".join(_sql_literal(v, elem_type) for v in (param.values or []))
            literal = f"[{items}]"
        else:
            literal = _sql_literal(getattr(param, "value", None), getattr(param, "type_", "STRING"))
        rendered = re.sub(rf"@{re.escape(name)}\b", lambda _m, rep=literal: rep, rendered)
    return rendered


def _run_bq_query(query: str, parameters: list | None = None) -> tuple[list, str]:
    """Execute a parameterized BigQuery query and return (rows, rendered_sql)."""
    project_id, _, _ = _get_bq_config()
    client = bigquery.Client(project=project_id)
    job_config = bigquery.QueryJobConfig(query_parameters=parameters) if parameters else None
    result = client.query(query, job_config=job_config).result()
    return list(result), _render_bigquery_sql(query, parameters)


_PRIORITY_ALIASES = {
    "1": "1 - Critical",
    "p1": "1 - Critical",
    "priority 1": "1 - Critical",
    "critical": "1 - Critical",
    "1 - critical": "1 - Critical",
    "2": "2 - High",
    "p2": "2 - High",
    "priority 2": "2 - High",
    "high": "2 - High",
    "2 - high": "2 - High",
    "3": "3 - Moderate",
    "p3": "3 - Moderate",
    "priority 3": "3 - Moderate",
    "moderate": "3 - Moderate",
    "medium": "3 - Moderate",
    "3 - moderate": "3 - Moderate",
    "4": "4 - Low",
    "p4": "4 - Low",
    "priority 4": "4 - Low",
    "low": "4 - Low",
    "4 - low": "4 - Low",
}


def _normalize_priority(priority: str | None) -> str | None:
    """Normalize shorthand priorities (e.g. 'P1', 'Critical', '1') to ServiceNow labels."""
    if not priority or not str(priority).strip():
        return None
    cleaned = str(priority).strip()
    return _PRIORITY_ALIASES.get(cleaned.lower(), cleaned)


def _add_optional_filters(
    conditions: list[str],
    parameters: list,
    assignment_group: str | None = None,
    priority: str | None = None,
) -> tuple[str, str]:
    """Append parameterized assignment_group and priority filters; return display labels."""
    if assignment_group and str(assignment_group).strip():
        group_val = str(assignment_group).strip()
        conditions.append("LOWER(assignment_group) = LOWER(@assignment_group)")
        parameters.append(
            bigquery.ScalarQueryParameter("assignment_group", "STRING", group_val)
        )
    else:
        group_val = "ALL GROUPS"

    norm_priority = _normalize_priority(priority)
    if norm_priority:
        conditions.append("LOWER(priority) = LOWER(@priority)")
        parameters.append(
            bigquery.ScalarQueryParameter("priority", "STRING", norm_priority)
        )
    else:
        norm_priority = "ALL PRIORITIES"

    return group_val, norm_priority


_GROUP_BY_MAP = {
    "assignment_group": (["assignment_group"], "assignment_group"),
    "group": (["assignment_group"], "assignment_group"),
    "priority": (["priority"], "priority"),
    "both": (["assignment_group", "priority"], "assignment_group + priority"),
    "assignment_group_and_priority": (["assignment_group", "priority"], "assignment_group + priority"),
    "assignment_group,priority": (["assignment_group", "priority"], "assignment_group + priority"),
    "assignment_group + priority": (["assignment_group", "priority"], "assignment_group + priority"),
    "group_and_priority": (["assignment_group", "priority"], "assignment_group + priority"),
}


def _resolve_group_by(group_by: str = "assignment_group") -> tuple[list[str], str]:
    """Normalize group_by ('assignment_group', 'priority', or 'both') to SQL columns and label."""
    key = (group_by or "assignment_group").strip().lower()
    if key not in _GROUP_BY_MAP:
        raise ValueError("group_by must be 'assignment_group', 'priority', or 'both'.")
    return _GROUP_BY_MAP[key]


def _grouped_order_clause(group_cols: list[str], default_metric_order: str) -> str:
    if group_cols == ["priority"]:
        return "priority ASC"
    if len(group_cols) == 2:
        return "assignment_group ASC, priority ASC"
    return default_metric_order


def _run_grouped_count_query(
    *,
    date_column: str,
    time_scope: str,
    month: int | None,
    year: int | None,
    assignment_group: str | None,
    priority: str | None,
    group_by: str,
    metric_field: str,
    extra_conditions: list[str] | None = None,
    legacy_key: str | None = None,
) -> dict:
    """Execute a grouped COUNT(*) BigQuery query by assignment_group, priority, or both."""
    try:
        project_id, dataset_id, table_id = _get_bq_config()
        table_name = f"`{project_id}.{dataset_id}.{table_id}`"

        group_cols, grouped_by_label = _resolve_group_by(group_by)
        conditions, parameters = _build_date_filter(date_column, time_scope, month, year)
        if extra_conditions:
            conditions = [*extra_conditions, *conditions]
        group_label, priority_label = _add_optional_filters(
            conditions, parameters, assignment_group=assignment_group, priority=priority
        )
        where_clause = _format_where(conditions)
        select_cols = ", ".join(group_cols)
        order_clause = _grouped_order_clause(group_cols, f"{metric_field} DESC")

        query = f"""
            SELECT
                {select_cols},
                COUNT(*) AS {metric_field}
            FROM {table_name}
            {where_clause}
            GROUP BY {select_cols}
            ORDER BY {order_clause}
        """
        rows, sql_query = _run_bq_query(query, parameters)
        breakdown = [
            {
                **{col: row[col] for col in group_cols},
                metric_field: int(row[metric_field]),
            }
            for row in rows
        ]
        result = {
            "status": "SUCCESS",
            "period": _format_period(time_scope, month, year),
            "assignment_group": group_label,
            "priority": priority_label,
            "grouped_by": grouped_by_label,
            "breakdown": breakdown,
            "sql_query": sql_query,
        }
        if legacy_key:
            result[legacy_key] = breakdown
        return result
    except Exception as exc:
        return {"status": "ERROR", "message": str(exc)}


def _format_where(conditions: list[str]) -> str:
    """Format SQL WHERE conditions cleanly across multiple lines."""
    if not conditions:
        return ""
    return "WHERE " + "\n  AND ".join(conditions)


def _format_period(time_scope: str, month: int | None, year: int | None) -> str:
    scope = (time_scope or "ALL").upper().strip()
    if scope == "MONTH" and year and month:
        return f"{int(year)}-{int(month):02d}"
    if scope == "YEAR" and year:
        return f"{int(year)}"
    return "ALL AVAILABLE DATA"


def _build_date_filter(
    date_column: str,
    time_scope: str,
    month: int | None = None,
    year: int | None = None,
) -> tuple[list[str], list]:
    """Build parameterized UTC timestamp bounds for opened_date or closed_date."""
    scope = (time_scope or "ALL").upper().strip()
    if scope not in {"MONTH", "YEAR", "ALL"}:
        raise ValueError("time_scope must be 'MONTH', 'YEAR', or 'ALL'.")

    conditions: list[str] = []
    parameters: list = []

    if scope == "YEAR":
        if year is None:
            raise ValueError("For YEAR scope, year is required.")
        year = int(year)
        if year < 2000 or year > 2100:
            raise ValueError("year must be a valid four-digit year.")
        start_date = datetime(year, 1, 1, tzinfo=timezone.utc)
        end_date = datetime(year + 1, 1, 1, tzinfo=timezone.utc)
        conditions.append(f"{date_column} >= @start_date")
        conditions.append(f"{date_column} < @end_date")
        parameters.extend(
            [
                bigquery.ScalarQueryParameter("start_date", "TIMESTAMP", start_date),
                bigquery.ScalarQueryParameter("end_date", "TIMESTAMP", end_date),
            ]
        )
    elif scope == "MONTH":
        if month is None or year is None:
            raise ValueError("For MONTH scope, both month and year are required.")
        month = int(month)
        year = int(year)
        if month < 1 or month > 12:
            raise ValueError("month must be between 1 and 12.")
        if year < 2000 or year > 2100:
            raise ValueError("year must be a valid four-digit year.")

        start_date = datetime(year, month, 1, tzinfo=timezone.utc)
        if month == 12:
            end_date = datetime(year + 1, 1, 1, tzinfo=timezone.utc)
        else:
            end_date = datetime(year, month + 1, 1, tzinfo=timezone.utc)

        conditions.append(f"{date_column} >= @start_date")
        conditions.append(f"{date_column} < @end_date")
        parameters.extend(
            [
                bigquery.ScalarQueryParameter("start_date", "TIMESTAMP", start_date),
                bigquery.ScalarQueryParameter("end_date", "TIMESTAMP", end_date),
            ]
        )

    return conditions, parameters


# ==============================================================================
# 1. Incident Summary & Currently Open Incidents Tools (closed_date IS NULL)
# ==============================================================================


def count_all_incidents(
    time_scope: str = "ALL",
    month: int | None = None,
    year: int | None = None,
    assignment_group: str | None = None,
    priority: str | None = None,
) -> dict:
    """Return total incident count (all statuses) with optional time, assignment_group, and priority filters."""
    try:
        project_id, dataset_id, table_id = _get_bq_config()
        table_name = f"`{project_id}.{dataset_id}.{table_id}`"
        conditions, parameters = _build_date_filter("opened_date", time_scope, month, year)
        group_label, priority_label = _add_optional_filters(
            conditions, parameters, assignment_group=assignment_group, priority=priority
        )
        where_clause = _format_where(conditions)
        query = f"""
            SELECT COUNT(*) AS total_incidents
            FROM {table_name}
            {where_clause}
        """
        rows, sql_query = _run_bq_query(query, parameters)
        row = rows[0]
        return {
            "status": "SUCCESS",
            "period": _format_period(time_scope, month, year),
            "assignment_group": group_label,
            "priority": priority_label,
            "total_incidents": int(row["total_incidents"]),
            "sql_query": sql_query,
        }
    except Exception as exc:
        return {"status": "ERROR", "message": str(exc)}


def count_currently_open_incidents(
    time_scope: str = "ALL",
    month: int | None = None,
    year: int | None = None,
    assignment_group: str | None = None,
    priority: str | None = None,
) -> dict:
    """Count currently open incidents (closed_date IS NULL) with optional opened_date month/year, assignment_group, and priority."""
    try:
        project_id, dataset_id, table_id = _get_bq_config()
        table_name = f"`{project_id}.{dataset_id}.{table_id}`"

        conditions, parameters = _build_date_filter("opened_date", time_scope, month, year)
        conditions.insert(0, "closed_date IS NULL")
        group_label, priority_label = _add_optional_filters(
            conditions, parameters, assignment_group=assignment_group, priority=priority
        )

        where_clause = _format_where(conditions)
        query = f"""
            SELECT COUNT(*) AS total_open_incidents
            FROM {table_name}
            {where_clause}
        """
        rows, sql_query = _run_bq_query(query, parameters)
        row = rows[0]
        return {
            "status": "SUCCESS",
            "period": _format_period(time_scope, month, year),
            "assignment_group": group_label,
            "priority": priority_label,
            "total_open_incidents": int(row["total_open_incidents"]),
            "sql_query": sql_query,
        }
    except Exception as exc:
        return {"status": "ERROR", "message": str(exc)}


def get_currently_open_incident_details(
    time_scope: str = "ALL",
    month: int | None = None,
    year: int | None = None,
    assignment_group: str | None = None,
    priority: str | None = None,
    limit: int = 50,
) -> dict:
    """Retrieve row-level currently open incidents (closed_date IS NULL) with optional time, assignment_group, and priority."""
    try:
        project_id, dataset_id, table_id = _get_bq_config()
        table_name = f"`{project_id}.{dataset_id}.{table_id}`"

        limit = max(1, min(int(limit), 200))
        conditions, parameters = _build_date_filter("opened_date", time_scope, month, year)
        conditions.insert(0, "closed_date IS NULL")
        group_label, priority_label = _add_optional_filters(
            conditions, parameters, assignment_group=assignment_group, priority=priority
        )

        where_clause = _format_where(conditions)
        query = f"""
            SELECT
                incident_id,
                opened_date,
                closed_date,
                status,
                assignment_group,
                assignee,
                category,
                priority,
                short_description
            FROM {table_name}
            {where_clause}
            ORDER BY opened_date DESC
            LIMIT @limit
        """
        parameters.append(bigquery.ScalarQueryParameter("limit", "INT64", limit))
        rows, sql_query = _run_bq_query(query, parameters)

        incidents = [
            {
                "incident_id": row["incident_id"],
                "opened_date": row["opened_date"].isoformat() if row["opened_date"] else None,
                "closed_date": row["closed_date"].isoformat() if row["closed_date"] else None,
                "status": row["status"],
                "assignment_group": row["assignment_group"],
                "assignee": row["assignee"],
                "category": row["category"],
                "priority": row["priority"],
                "short_description": row["short_description"],
            }
            for row in rows
        ]
        return {
            "status": "SUCCESS",
            "period": _format_period(time_scope, month, year),
            "assignment_group": group_label,
            "priority": priority_label,
            "count": len(incidents),
            "incidents": incidents,
            "sql_query": sql_query,
        }
    except Exception as exc:
        return {"status": "ERROR", "message": str(exc)}


def count_open_incidents_by_group(
    time_scope: str = "ALL",
    month: int | None = None,
    year: int | None = None,
    assignment_group: str | None = None,
    priority: str | None = None,
    group_by: str = "assignment_group",
) -> dict:
    """Return currently open incidents (closed_date IS NULL) grouped by assignment_group, priority, or both."""
    return _run_grouped_count_query(
        date_column="opened_date",
        time_scope=time_scope,
        month=month,
        year=year,
        assignment_group=assignment_group,
        priority=priority,
        group_by=group_by,
        metric_field="open_incident_count",
        extra_conditions=["closed_date IS NULL"],
        legacy_key="open_incidents_by_assignment_group",
    )


def count_all_incidents_breakdown(
    time_scope: str = "ALL",
    month: int | None = None,
    year: int | None = None,
    assignment_group: str | None = None,
    priority: str | None = None,
    group_by: str = "assignment_group",
) -> dict:
    """Return total incident counts (all statuses) grouped by assignment_group, priority, or both."""
    return _run_grouped_count_query(
        date_column="opened_date",
        time_scope=time_scope,
        month=month,
        year=year,
        assignment_group=assignment_group,
        priority=priority,
        group_by=group_by,
        metric_field="total_incidents",
    )


# ==============================================================================
# 2. Opened Incidents Specialist Tools (opened_date in period, regardless of status)
# ==============================================================================


def count_opened_incidents_breakdown(
    time_scope: str = "ALL",
    month: int | None = None,
    year: int | None = None,
    assignment_group: str | None = None,
    priority: str | None = None,
    group_by: str = "assignment_group",
) -> dict:
    """Return incidents opened in period grouped by assignment_group, priority, or both."""
    return _run_grouped_count_query(
        date_column="opened_date",
        time_scope=time_scope,
        month=month,
        year=year,
        assignment_group=assignment_group,
        priority=priority,
        group_by=group_by,
        metric_field="opened_incident_count",
    )


def count_opened_incidents(
    time_scope: str = "ALL",
    month: int | None = None,
    year: int | None = None,
    assignment_group: str | None = None,
    priority: str | None = None,
) -> dict:
    """Count all incidents opened in a given time_scope with optional assignment_group and priority (includes open and closed)."""
    try:
        project_id, dataset_id, table_id = _get_bq_config()
        table_name = f"`{project_id}.{dataset_id}.{table_id}`"

        conditions, parameters = _build_date_filter("opened_date", time_scope, month, year)
        group_label, priority_label = _add_optional_filters(
            conditions, parameters, assignment_group=assignment_group, priority=priority
        )

        where_clause = _format_where(conditions)
        query = f"""
            SELECT COUNT(*) AS total_opened_incidents
            FROM {table_name}
            {where_clause}
        """.strip()

        rows, sql_query = _run_bq_query(query, parameters)
        row = rows[0]
        return {
            "status": "SUCCESS",
            "period": _format_period(time_scope, month, year),
            "assignment_group": group_label,
            "priority": priority_label,
            "total_opened_incidents": int(row["total_opened_incidents"]),
            "sql_query": sql_query,
        }
    except Exception as exc:
        return {"status": "ERROR", "message": str(exc)}


def get_opened_incident_details(
    time_scope: str = "ALL",
    month: int | None = None,
    year: int | None = None,
    assignment_group: str | None = None,
    priority: str | None = None,
    limit: int = 50,
) -> dict:
    """Retrieve row-level incident details filtered by opened_date, optional assignment_group, and optional priority."""
    try:
        project_id, dataset_id, table_id = _get_bq_config()
        table_name = f"`{project_id}.{dataset_id}.{table_id}`"

        limit = max(1, min(int(limit), 200))
        conditions, parameters = _build_date_filter("opened_date", time_scope, month, year)
        group_label, priority_label = _add_optional_filters(
            conditions, parameters, assignment_group=assignment_group, priority=priority
        )

        where_clause = _format_where(conditions)
        query = f"""
            SELECT
                incident_id,
                opened_date,
                closed_date,
                status,
                assignment_group,
                assignee,
                category,
                priority,
                short_description
            FROM {table_name}
            {where_clause}
            ORDER BY opened_date DESC
            LIMIT @limit
        """
        parameters.append(bigquery.ScalarQueryParameter("limit", "INT64", limit))
        rows, sql_query = _run_bq_query(query, parameters)

        incidents = [
            {
                "incident_id": row["incident_id"],
                "opened_date": row["opened_date"].isoformat() if row["opened_date"] else None,
                "closed_date": row["closed_date"].isoformat() if row["closed_date"] else None,
                "status": row["status"],
                "assignment_group": row["assignment_group"],
                "assignee": row["assignee"],
                "category": row["category"],
                "priority": row["priority"],
                "short_description": row["short_description"],
            }
            for row in rows
        ]
        return {
            "status": "SUCCESS",
            "period": _format_period(time_scope, month, year),
            "assignment_group": group_label,
            "priority": priority_label,
            "count": len(incidents),
            "incidents": incidents,
            "sql_query": sql_query,
        }
    except Exception as exc:
        return {"status": "ERROR", "message": str(exc)}


# ==============================================================================
# 3. Closed Incidents Specialist Tools
# ==============================================================================


def count_closed_incidents(
    time_scope: str = "ALL",
    month: int | None = None,
    year: int | None = None,
    assignment_group: str | None = None,
    priority: str | None = None,
) -> dict:
    """Count closed incidents filtered by closed_date, optional assignment_group, and optional priority."""
    try:
        project_id, dataset_id, table_id = _get_bq_config()
        table_name = f"`{project_id}.{dataset_id}.{table_id}`"

        conditions, parameters = _build_date_filter("closed_date", time_scope, month, year)
        conditions.append("status = 'Closed'")
        group_label, priority_label = _add_optional_filters(
            conditions, parameters, assignment_group=assignment_group, priority=priority
        )

        where_clause = _format_where(conditions)
        query = f"""
            SELECT COUNT(*) AS total_closed_incidents
            FROM {table_name}
            {where_clause}
        """

        rows, sql_query = _run_bq_query(query, parameters)
        row = rows[0]
        return {
            "status": "SUCCESS",
            "period": _format_period(time_scope, month, year),
            "assignment_group": group_label,
            "priority": priority_label,
            "total_closed_incidents": int(row["total_closed_incidents"]),
            "sql_query": sql_query,
        }
    except Exception as exc:
        return {"status": "ERROR", "message": str(exc)}


def count_closed_incidents_by_group(
    time_scope: str = "ALL",
    month: int | None = None,
    year: int | None = None,
    assignment_group: str | None = None,
    priority: str | None = None,
    group_by: str = "assignment_group",
) -> dict:
    """Return closed incident counts grouped by assignment_group, priority, or both."""
    return _run_grouped_count_query(
        date_column="closed_date",
        time_scope=time_scope,
        month=month,
        year=year,
        assignment_group=assignment_group,
        priority=priority,
        group_by=group_by,
        metric_field="closed_incident_count",
        extra_conditions=["status = 'Closed'"],
        legacy_key="closed_incidents_by_assignment_group",
    )


def get_closed_incident_details(
    time_scope: str = "ALL",
    month: int | None = None,
    year: int | None = None,
    assignment_group: str | None = None,
    priority: str | None = None,
    limit: int = 50,
) -> dict:
    """Retrieve row-level closed incident records sorted by closed_date DESC with optional priority."""
    try:
        project_id, dataset_id, table_id = _get_bq_config()
        table_name = f"`{project_id}.{dataset_id}.{table_id}`"

        limit = max(1, min(int(limit), 200))
        conditions, parameters = _build_date_filter("closed_date", time_scope, month, year)
        conditions.append("status = 'Closed'")
        group_label, priority_label = _add_optional_filters(
            conditions, parameters, assignment_group=assignment_group, priority=priority
        )

        where_clause = _format_where(conditions)
        query = f"""
            SELECT
                incident_id,
                opened_date,
                closed_date,
                status,
                assignment_group,
                assignee,
                category,
                priority,
                short_description
            FROM {table_name}
            {where_clause}
            ORDER BY closed_date DESC
            LIMIT @limit
        """
        parameters.append(bigquery.ScalarQueryParameter("limit", "INT64", limit))
        rows, sql_query = _run_bq_query(query, parameters)

        incidents = [
            {
                "incident_id": row["incident_id"],
                "opened_date": row["opened_date"].isoformat() if row["opened_date"] else None,
                "closed_date": row["closed_date"].isoformat() if row["closed_date"] else None,
                "status": row["status"],
                "assignment_group": row["assignment_group"],
                "assignee": row["assignee"],
                "category": row["category"],
                "priority": row["priority"],
                "short_description": row["short_description"],
            }
            for row in rows
        ]
        return {
            "status": "SUCCESS",
            "period": _format_period(time_scope, month, year),
            "assignment_group": group_label,
            "priority": priority_label,
            "count": len(incidents),
            "incidents": incidents,
            "sql_query": sql_query,
        }
    except Exception as exc:
        return {"status": "ERROR", "message": str(exc)}


# ==============================================================================
# 4. MTTR (Mean Time To Resolve) Specialist Tools
# ==============================================================================


def calculate_mttr(
    time_scope: str = "ALL",
    month: int | None = None,
    year: int | None = None,
    assignment_group: str | None = None,
    priority: str | None = None,
) -> dict:
    """Compute Mean Time To Resolve (MTTR) in hours and days for closed incidents with optional priority."""
    try:
        project_id, dataset_id, table_id = _get_bq_config()
        table_name = f"`{project_id}.{dataset_id}.{table_id}`"

        conditions, parameters = _build_date_filter("closed_date", time_scope, month, year)
        conditions.extend(
            [
                "status = 'Closed'",
                "opened_date IS NOT NULL",
                "closed_date IS NOT NULL",
            ]
        )
        group_label, priority_label = _add_optional_filters(
            conditions, parameters, assignment_group=assignment_group, priority=priority
        )

        where_clause = _format_where(conditions)
        query = f"""
            SELECT
                COUNT(*) AS incident_count,
                AVG(TIMESTAMP_DIFF(closed_date, opened_date, SECOND)) AS avg_mttr_seconds
            FROM {table_name}
            {where_clause}
        """
        rows, sql_query = _run_bq_query(query, parameters)
        row = rows[0]

        incident_count = int(row["incident_count"] or 0)
        avg_seconds = float(row["avg_mttr_seconds"] or 0.0)
        return {
            "status": "SUCCESS",
            "period": _format_period(time_scope, month, year),
            "assignment_group": group_label,
            "priority": priority_label,
            "closed_incidents_used": incident_count,
            "mttr_hours": round(avg_seconds / 3600, 2),
            "mttr_days": round(avg_seconds / 86400, 2),
            "sql_query": sql_query,
        }
    except Exception as exc:
        return {"status": "ERROR", "message": str(exc)}


def calculate_mttr_by_group(
    time_scope: str = "ALL",
    month: int | None = None,
    year: int | None = None,
    assignment_group: str | None = None,
    priority: str | None = None,
    group_by: str = "assignment_group",
) -> dict:
    """Compute Mean Time To Resolve (MTTR) grouped by assignment_group, priority, or both."""
    try:
        project_id, dataset_id, table_id = _get_bq_config()
        table_name = f"`{project_id}.{dataset_id}.{table_id}`"

        group_cols, grouped_by_label = _resolve_group_by(group_by)
        conditions, parameters = _build_date_filter("closed_date", time_scope, month, year)
        conditions.extend(
            [
                "status = 'Closed'",
                "opened_date IS NOT NULL",
                "closed_date IS NOT NULL",
            ]
        )
        group_label, priority_label = _add_optional_filters(
            conditions, parameters, assignment_group=assignment_group, priority=priority
        )
        where_clause = _format_where(conditions)
        select_cols = ", ".join(group_cols)
        order_clause = _grouped_order_clause(group_cols, "avg_mttr_seconds DESC")

        query = f"""
            SELECT
                {select_cols},
                COUNT(*) AS closed_incident_count,
                AVG(TIMESTAMP_DIFF(closed_date, opened_date, SECOND)) AS avg_mttr_seconds
            FROM {table_name}
            {where_clause}
            GROUP BY {select_cols}
            ORDER BY {order_clause}
        """
        rows, sql_query = _run_bq_query(query, parameters)

        breakdown = []
        for row in rows:
            sec = float(row["avg_mttr_seconds"] or 0.0)
            breakdown.append(
                {
                    **{col: row[col] for col in group_cols},
                    "closed_incident_count": int(row["closed_incident_count"]),
                    "mttr_hours": round(sec / 3600, 2),
                    "mttr_days": round(sec / 86400, 2),
                }
            )
        return {
            "status": "SUCCESS",
            "period": _format_period(time_scope, month, year),
            "assignment_group": group_label,
            "priority": priority_label,
            "grouped_by": grouped_by_label,
            "breakdown": breakdown,
            "mttr_by_assignment_group": breakdown,
            "sql_query": sql_query,
        }
    except Exception as exc:
        return {"status": "ERROR", "message": str(exc)}


# ==============================================================================
# 5. Open Ticket Aging Specialist Tools (closed_date IS NULL)
# ==============================================================================


def calculate_open_incident_aging(
    time_scope: str = "ALL",
    month: int | None = None,
    year: int | None = None,
    assignment_group: str | None = None,
    priority: str | None = None,
) -> dict:
    """Calculate average backlog age in days for currently open incidents (closed_date IS NULL) with optional priority."""
    try:
        project_id, dataset_id, table_id = _get_bq_config()
        table_name = f"`{project_id}.{dataset_id}.{table_id}`"

        conditions, parameters = _build_date_filter("opened_date", time_scope, month, year)
        conditions.extend(
            [
                "closed_date IS NULL",
                "opened_date IS NOT NULL",
            ]
        )
        group_label, priority_label = _add_optional_filters(
            conditions, parameters, assignment_group=assignment_group, priority=priority
        )

        where_clause = _format_where(conditions)
        query = f"""
            SELECT
                COUNT(*) AS open_incident_count,
                AVG(TIMESTAMP_DIFF(CURRENT_TIMESTAMP(), opened_date, SECOND)) AS avg_age_seconds
            FROM {table_name}
            {where_clause}
        """
        rows, sql_query = _run_bq_query(query, parameters)
        row = rows[0]

        incident_count = int(row["open_incident_count"] or 0)
        avg_seconds = float(row["avg_age_seconds"] or 0.0)
        return {
            "status": "SUCCESS",
            "period": _format_period(time_scope, month, year),
            "assignment_group": group_label,
            "priority": priority_label,
            "open_incident_count": incident_count,
            "average_aging_days": round(avg_seconds / 86400, 2),
            "sql_query": sql_query,
        }
    except Exception as exc:
        return {"status": "ERROR", "message": str(exc)}


def calculate_open_incident_aging_by_group(
    time_scope: str = "ALL",
    month: int | None = None,
    year: int | None = None,
    assignment_group: str | None = None,
    priority: str | None = None,
    group_by: str = "assignment_group",
) -> dict:
    """Calculate open incident backlog aging (closed_date IS NULL) grouped by assignment_group, priority, or both."""
    try:
        project_id, dataset_id, table_id = _get_bq_config()
        table_name = f"`{project_id}.{dataset_id}.{table_id}`"

        group_cols, grouped_by_label = _resolve_group_by(group_by)
        conditions, parameters = _build_date_filter("opened_date", time_scope, month, year)
        conditions.extend(
            [
                "closed_date IS NULL",
                "opened_date IS NOT NULL",
            ]
        )
        group_label, priority_label = _add_optional_filters(
            conditions, parameters, assignment_group=assignment_group, priority=priority
        )
        where_clause = _format_where(conditions)
        select_cols = ", ".join(group_cols)
        order_clause = _grouped_order_clause(group_cols, "avg_age_seconds DESC")

        query = f"""
            SELECT
                {select_cols},
                COUNT(*) AS open_incident_count,
                AVG(TIMESTAMP_DIFF(CURRENT_TIMESTAMP(), opened_date, SECOND)) AS avg_age_seconds
            FROM {table_name}
            {where_clause}
            GROUP BY {select_cols}
            ORDER BY {order_clause}
        """
        rows, sql_query = _run_bq_query(query, parameters)

        breakdown = []
        for row in rows:
            sec = float(row["avg_age_seconds"] or 0.0)
            breakdown.append(
                {
                    **{col: row[col] for col in group_cols},
                    "open_incident_count": int(row["open_incident_count"]),
                    "average_aging_days": round(sec / 86400, 2),
                }
            )
        return {
            "status": "SUCCESS",
            "period": _format_period(time_scope, month, year),
            "assignment_group": group_label,
            "priority": priority_label,
            "grouped_by": grouped_by_label,
            "breakdown": breakdown,
            "open_aging_by_assignment_group": breakdown,
            "sql_query": sql_query,
        }
    except Exception as exc:
        return {"status": "ERROR", "message": str(exc)}


_CHART_PALETTE = [
    "#4e79c7",
    "#3d9986",
    "#7c6bc4",
    "#cf8d43",
    "#c96472",
    "#3b9ab2",
    "#5b72c9",
    "#ae6699",
]

_METRIC_ALIASES = {
    "all": "all_incidents",
    "all_incidents": "all_incidents",
    "total": "all_incidents",
    "total_incidents": "all_incidents",
    "open": "currently_open",
    "currently_open": "currently_open",
    "open_incidents": "currently_open",
    "opened": "opened_incidents",
    "opened_incidents": "opened_incidents",
    "closed": "closed_incidents",
    "closed_incidents": "closed_incidents",
    "mttr": "mttr",
    "mean_time_to_resolve": "mttr",
    "aging": "aging",
    "open_aging": "aging",
    "average_aging": "aging",
}

_METRIC_DEFS = {
    "all_incidents": {
        "title": "Total Incidents",
        "date_col": "opened_date",
        "conditions": ["opened_date IS NOT NULL"],
        "expr": "COUNT(*)",
        "unit": "incidents",
        "is_float": False,
    },
    "currently_open": {
        "title": "Currently Open Incidents",
        "date_col": "opened_date",
        "conditions": ["closed_date IS NULL", "opened_date IS NOT NULL"],
        "expr": "COUNT(*)",
        "unit": "incidents",
        "is_float": False,
    },
    "opened_incidents": {
        "title": "Opened Incidents",
        "date_col": "opened_date",
        "conditions": ["opened_date IS NOT NULL"],
        "expr": "COUNT(*)",
        "unit": "incidents",
        "is_float": False,
    },
    "closed_incidents": {
        "title": "Closed Incidents",
        "date_col": "closed_date",
        "conditions": ["status = 'Closed'", "closed_date IS NOT NULL"],
        "expr": "COUNT(*)",
        "unit": "incidents",
        "is_float": False,
    },
    "mttr": {
        "title": "Mean Time To Resolve (MTTR)",
        "date_col": "closed_date",
        "conditions": ["status = 'Closed'", "opened_date IS NOT NULL", "closed_date IS NOT NULL"],
        "expr": "ROUND(AVG(TIMESTAMP_DIFF(closed_date, opened_date, SECOND)) / 3600.0, 2)",
        "unit": "hours",
        "is_float": True,
    },
    "aging": {
        "title": "Average Open Incident Aging",
        "date_col": "opened_date",
        "conditions": ["closed_date IS NULL", "opened_date IS NOT NULL"],
        "expr": "ROUND(AVG(TIMESTAMP_DIFF(CURRENT_TIMESTAMP(), opened_date, SECOND)) / 86400.0, 2)",
        "unit": "days",
        "is_float": True,
    },
}

_CHART_TYPE_ALIASES = {
    "bar": "bar",
    "bar_chart": "bar",
    "bar chart": "bar",
    "stacked": "stacked_bar",
    "stacked_bar": "stacked_bar",
    "stacked bar": "stacked_bar",
    "stacked_bar_chart": "stacked_bar",
    "stacked bar chart": "stacked_bar",
    "line": "line",
    "line_chart": "line",
    "line chart": "line",
    "trend": "line",
    "pie": "pie",
    "pie_chart": "pie",
    "pie chart": "pie",
    "donut": "pie",
}


def _resolve_metric_key(metric: str) -> str:
    key = (metric or "").strip().lower().replace("-", "_").replace(" ", "_")
    if key in _METRIC_ALIASES:
        return _METRIC_ALIASES[key]
    raise ValueError(
        "metric must be one of: all_incidents, currently_open, opened_incidents, closed_incidents, mttr, aging."
    )


def _format_month_label(ym: str) -> str:
    """Format 'YYYY-MM' into 'MON YYYY' (e.g. '2026-03' -> 'Mar 2026')."""
    try:
        return datetime.strptime(str(ym), "%Y-%m").strftime("%b %Y")
    except Exception:
        return str(ym)


def get_metric_trend(
    metric: str,
    time_scope: str = "ALL",
    month: int | None = None,
    year: int | None = None,
    assignment_group: str | None = None,
    priority: str | None = None,
    split_by: str | None = None,
) -> dict:
    """Fetch monthly time-series trend data for any DataOps metric, optionally split by assignment_group or priority."""
    try:
        metric_key = _resolve_metric_key(metric)
        spec = _METRIC_DEFS[metric_key]
        project_id, dataset_id, table_id = _get_bq_config()
        table_name = f"`{project_id}.{dataset_id}.{table_id}`"

        split_col: str | None = None
        if split_by and str(split_by).strip():
            s_key = str(split_by).strip().lower()
            if s_key in {"assignment_group", "group"}:
                split_col = "assignment_group"
            elif s_key == "priority":
                split_col = "priority"
            else:
                raise ValueError("split_by must be 'assignment_group', 'priority', or None.")

        conditions, parameters = _build_date_filter(spec["date_col"], time_scope, month, year)
        conditions = [*spec["conditions"], *conditions]
        group_label, priority_label = _add_optional_filters(
            conditions, parameters, assignment_group=assignment_group, priority=priority
        )
        where_clause = _format_where(conditions)
        month_expr = f"FORMAT_TIMESTAMP('%Y-%m', {spec['date_col']})"

        if split_col:
            query = f"""
                SELECT
                    {month_expr} AS month,
                    {split_col},
                    {spec['expr']} AS metric_value
                FROM {table_name}
                {where_clause}
                GROUP BY month, {split_col}
                ORDER BY month ASC, {split_col} ASC
            """
        else:
            query = f"""
                SELECT
                    {month_expr} AS month,
                    {spec['expr']} AS metric_value
                FROM {table_name}
                {where_clause}
                GROUP BY month
                ORDER BY month ASC
            """

        rows, sql_query = _run_bq_query(query, parameters)
        cast_fn = float if spec["is_float"] else int
        trend = [
            {
                "month": _format_month_label(row["month"]),
                **({split_col: row[split_col]} if split_col else {}),
                "value": cast_fn(row["metric_value"] or 0),
                **(
                    {"mttr_days": round(float(row["metric_value"] or 0) / 24.0, 2)}
                    if metric_key == "mttr"
                    else {}
                ),
            }
            for row in rows
        ]
        return {
            "status": "SUCCESS",
            "metric": metric_key,
            "metric_title": spec["title"],
            "unit": spec["unit"],
            "period": _format_period(time_scope, month, year),
            "assignment_group": group_label,
            "priority": priority_label,
            "split_by": split_col,
            "trend": trend,
            "sql_query": sql_query,
        }
    except Exception as exc:
        return {"status": "ERROR", "message": str(exc)}


def create_chart_spec(
    metric: str,
    chart_type: str,
    time_scope: str = "ALL",
    month: int | None = None,
    year: int | None = None,
    assignment_group: str | None = None,
    priority: str | None = None,
    group_by: str | None = None,
    dimension: str = "auto",
    title: str | None = None,
) -> dict:
    """Build a structured chart payload for the UI to render automatically (never output JSON in chat text).

    Supported chart_type values: 'bar', 'stacked_bar', 'line', 'pie'.
    Supported dimension values: 'auto', 'trend', 'assignment_group', 'priority', 'both', 'trend_by_group', 'trend_by_priority'.
    """
    try:
        metric_key = _resolve_metric_key(metric)
        spec = _METRIC_DEFS[metric_key]
        ctype_key = (chart_type or "").strip().lower()
        if ctype_key not in _CHART_TYPE_ALIASES:
            raise ValueError("chart_type must be 'bar', 'stacked_bar', 'line', or 'pie'.")
        resolved_chart_type = _CHART_TYPE_ALIASES[ctype_key]

        dim_key = (dimension or "auto").strip().lower()
        if dim_key == "auto":
            if group_by and str(group_by).strip():
                dim_key = str(group_by).strip().lower()
            elif resolved_chart_type == "line":
                dim_key = "trend"
            elif resolved_chart_type == "stacked_bar":
                dim_key = "both"
            else:
                dim_key = "assignment_group"

        project_id, dataset_id, table_id = _get_bq_config()
        table_name = f"`{project_id}.{dataset_id}.{table_id}`"
        cast_fn = float if spec["is_float"] else int

        chart_rows: list[dict] = []
        series: list[dict] = []
        sql_query = ""
        period_label = _format_period(time_scope, month, year)

        if dim_key in {"trend", "trend_by_group", "trend_by_priority"}:
            split_col = (
                "assignment_group"
                if dim_key == "trend_by_group"
                else ("priority" if dim_key == "trend_by_priority" else None)
            )
            trend_res = get_metric_trend(
                metric=metric_key,
                time_scope=time_scope,
                month=month,
                year=year,
                assignment_group=assignment_group,
                priority=priority,
                split_by=split_col,
            )
            if trend_res.get("status") != "SUCCESS":
                return trend_res
            sql_query = trend_res.get("sql_query", "")
            raw_trend = trend_res.get("trend", [])

            if split_col:
                pivoted: dict[str, dict] = {}
                split_keys: list[str] = []
                for item in raw_trend:
                    m_label = str(item["month"])
                    s_val = str(item[split_col] or "Unknown")
                    if s_val not in split_keys:
                        split_keys.append(s_val)
                    row_obj = pivoted.setdefault(m_label, {"label": m_label})
                    row_obj[s_val] = item["value"]
                if split_col == "priority":
                    split_keys.sort()
                chart_rows = list(pivoted.values())
                series = [
                    {
                        "key": key,
                        "label": key,
                        "color": _CHART_PALETTE[idx % len(_CHART_PALETTE)],
                    }
                    for idx, key in enumerate(split_keys)
                ]
            else:
                chart_rows = [
                    {"label": str(item["month"]), "value": item["value"]}
                    for item in raw_trend
                ]
                series = [
                    {
                        "key": "value",
                        "label": f"{spec['title']} ({spec['unit']})",
                        "color": _CHART_PALETTE[0],
                    }
                ]
        else:
            group_cols, _ = _resolve_group_by(dim_key)
            conditions, parameters = _build_date_filter(spec["date_col"], time_scope, month, year)
            conditions = [*spec["conditions"], *conditions]
            _add_optional_filters(
                conditions, parameters, assignment_group=assignment_group, priority=priority
            )
            where_clause = _format_where(conditions)
            select_cols = ", ".join(group_cols)
            order_clause = _grouped_order_clause(group_cols, "metric_value DESC")

            query = f"""
                SELECT
                    {select_cols},
                    {spec['expr']} AS metric_value
                FROM {table_name}
                {where_clause}
                GROUP BY {select_cols}
                ORDER BY {order_clause}
            """
            rows, sql_query = _run_bq_query(query, parameters)

            if len(group_cols) == 2:
                if resolved_chart_type == "pie":
                    chart_rows = [
                        {
                            "label": f"{row['assignment_group']} · {row['priority']}",
                            "value": cast_fn(row["metric_value"] or 0),
                        }
                        for row in rows
                    ]
                    series = [
                        {
                            "key": "value",
                            "label": f"{spec['title']} ({spec['unit']})",
                            "color": _CHART_PALETTE[0],
                        }
                    ]
                else:
                    pivoted_groups: dict[str, dict] = {}
                    priorities_seen: list[str] = []
                    for row in rows:
                        grp = str(row["assignment_group"] or "Unknown")
                        prio = str(row["priority"] or "Unknown")
                        if prio not in priorities_seen:
                            priorities_seen.append(prio)
                        row_obj = pivoted_groups.setdefault(grp, {"label": grp})
                        row_obj[prio] = cast_fn(row["metric_value"] or 0)
                    priorities_seen.sort()
                    chart_rows = list(pivoted_groups.values())
                    series = [
                        {
                            "key": prio,
                            "label": prio,
                            "color": _CHART_PALETTE[idx % len(_CHART_PALETTE)],
                        }
                        for idx, prio in enumerate(priorities_seen)
                    ]
            else:
                col = group_cols[0]
                chart_rows = [
                    {
                        "label": str(row[col] or "Unknown"),
                        "value": cast_fn(row["metric_value"] or 0),
                    }
                    for row in rows
                ]
                series = [
                    {
                        "key": "value",
                        "label": f"{spec['title']} ({spec['unit']})",
                        "color": _CHART_PALETTE[0],
                    }
                ]

        if not title:
            scope_parts = []
            if assignment_group:
                scope_parts.append(assignment_group)
            if priority:
                scope_parts.append(_normalize_priority(priority) or priority)
            if period_label != "ALL AVAILABLE DATA":
                scope_parts.append(period_label)
            suffix = f" ({' · '.join(scope_parts)})" if scope_parts else ""
            title = f"{spec['title']}{suffix}"

        chart_spec = {
            "chart_type": resolved_chart_type,
            "title": title,
            "metric": metric_key,
            "unit": spec["unit"],
            "x_key": "label",
            "series": series,
            "data": chart_rows,
            "sql_query": sql_query,
        }
        return {
            "status": "SUCCESS",
            "chart_spec": chart_spec,
            "sql_query": sql_query,
        }
    except Exception as exc:
        return {"status": "ERROR", "message": str(exc)}


def get_dataops_dashboard_kpis() -> dict:
    """Aggregate high-level ServiceNow KPIs for the Agentic DataOps UI header cards."""
    project_id, dataset_id, table_id = _get_bq_config()
    total_res = count_all_incidents()
    open_groups_res = count_open_incidents_by_group()
    mttr_res = calculate_mttr("ALL")
    aging_res = calculate_open_incident_aging("ALL")

    open_groups = open_groups_res.get("open_incidents_by_assignment_group", [])
    total_open = sum(g.get("open_incident_count", 0) for g in open_groups)
    total_incidents = total_res.get("total_incidents", 0)

    return {
        "status": "SUCCESS" if total_res.get("status") == "SUCCESS" else "WARN",
        "table": f"{project_id}.{dataset_id}.{table_id}",
        "total_incidents": total_incidents,
        "total_open_incidents": total_open,
        "total_closed_incidents": max(0, total_incidents - total_open),
        "mttr_hours": mttr_res.get("mttr_hours", 0.0),
        "mttr_days": mttr_res.get("mttr_days", 0.0),
        "average_aging_days": aging_res.get("average_aging_days", 0.0),
        "open_by_group": open_groups,
        "error": total_res.get("message") if total_res.get("status") == "ERROR" else None,
    }

