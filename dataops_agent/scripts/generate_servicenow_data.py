"""Generate synthetic ServiceNow ITSM incidents (Jan–Nov 2026) and load into BigQuery."""

import calendar
import math
import os
import random
from datetime import datetime, timedelta
import pandas as pd
from dotenv import load_dotenv
from google.cloud import bigquery

load_dotenv()

# Project Configuration (inherits from .env or defaults to workspace BigQuery config)
PROJECT_ID = (
    os.getenv("BQ_PROJECT_ID")
    or os.getenv("GOOGLE_CLOUD_PROJECT")
    or os.getenv("PROJECT_ID")
    or "solar-dialect-264808"
)
DATASET_ID = os.getenv("BQ_DATASET_ID", "servicenow_itsm")
TABLE_ID = os.getenv("BQ_TABLE_ID", "incidents")

TARGET_YEAR = 2026
TARGET_MONTHS = range(1, 12)  # January 2026 through November 2026
NOV_END = datetime(2026, 11, 30, 23, 59, 59)

ASSIGNMENT_GROUPS = [
    "Database Admin",
    "Network Support",
    "Service Desk",
    "Cloud Infrastructure",
    "Cyber Security",
    "Application Dev",
]

ASSIGNEES = {
    "Database Admin": ["Alice M.", "Bob K."],
    "Network Support": ["Charlie D.", "Diana P."],
    "Service Desk": ["Evan R.", "Fiona L."],
    "Cloud Infrastructure": ["George B.", "Hannah T."],
    "Cyber Security": ["Ian W.", "Julia S."],
    "Application Dev": ["Kevin V.", "Laura C."],
}

CATEGORIES = ["Hardware", "Software", "Network", "Database", "Security"]
OPEN_STATUSES = ["New", "In Progress", "On Hold"]

# Per-priority generation policy:
# - count_range: inclusive per-assignment-group per-month volume
# - min_hours / max_hours: compliant resolution SLA window
# - breach_hours: middle-month SLA breach resolution range
# - open_months: months permitted to retain open tickets (None = any month)
# - open_rate_range: per-(month, group) open-ticket ratio range
_PRIORITY_SPECS = {
    "1 - Critical": {
        "count_range": (2, 3),
        "min_hours": 0.3,
        "max_hours": 4.0,
        "breach_hours": (5.5, 16.0),
        "breach_rate_range": (0.34, 0.70),
        "open_months": set(),
        "open_rate_range": (0.0, 0.0),
    },
    "2 - High": {
        "count_range": (20, 30),
        "min_hours": 0.5,
        "max_hours": 8.0,
        "breach_hours": (9.5, 28.0),
        "breach_rate_range": (0.14, 0.38),
        "open_months": {11},  # Open P2 tickets only in the latest month (Nov 2026)
        "open_rate_range": (0.15, 0.38),
    },
    "3 - Moderate": {
        "count_range": (1000, 2000),
        "min_hours": 1.0,
        "max_hours": 120.0,  # 5 days max
        "breach_hours": (128.0, 264.0),
        "breach_rate_range": (0.10, 0.28),
        "open_months": None,
        "open_rate_range": (0.05, 0.24),
    },
    "4 - Low": {
        "count_range": (4000, 5000),
        "min_hours": 2.0,
        "max_hours": 240.0,  # 10 days max
        "breach_hours": (252.0, 480.0),
        "breach_rate_range": (0.10, 0.28),
        "open_months": None,
        "open_rate_range": (0.07, 0.30),
    },
}


def _group_month_breach_map(seed: int | None = None) -> dict[tuple[str, str], set[int]]:
    """Select distinct middle months (Mar–Sep 2026) for SLA breaches per group and priority."""
    rng = random.Random(seed) if seed is not None else random
    middle_months = [3, 4, 5, 6, 7, 8, 9]
    breach_map: dict[tuple[str, str], set[int]] = {}
    for group in ASSIGNMENT_GROUPS:
        for priority in _PRIORITY_SPECS:
            k = rng.randint(2, 4)
            breach_map[(group, priority)] = set(rng.sample(middle_months, k))
    return breach_map


def _sample_resolution_hours(
    spec: dict,
    target_ratio: float,
    is_breach: bool,
) -> float:
    """Sample a compliant or SLA-breached resolution duration in hours."""
    if is_breach:
        low, high = spec["breach_hours"]
        return random.triangular(low, high, (low + high) * 0.45)

    min_h = spec["min_hours"]
    max_h = spec["max_hours"]
    # Skew within [min_h, max_h] around target_ratio using Beta concentration so monthly MTTR varies
    concentration = 4.2
    alpha = max(0.7, target_ratio * concentration)
    beta = max(0.7, (1.0 - target_ratio) * concentration)
    scaled = random.betavariate(alpha, beta)
    return min_h + scaled * (max_h - min_h)


def _sample_month_timestamp(month_start: datetime, month_seconds: int, skew_alpha: float, skew_beta: float) -> datetime:
    """Sample a timestamp within a month using Beta day-of-month skew for variable Aging."""
    frac = random.betavariate(skew_alpha, skew_beta)
    return month_start + timedelta(seconds=frac * month_seconds)


def generate_incidents(seed: int | None = None) -> pd.DataFrame:
    """Create randomized ServiceNow incidents from Jan 2026 to Nov 2026."""
    if seed is not None:
        random.seed(seed)

    breach_map = _group_month_breach_map(seed)
    data = []

    for month in TARGET_MONTHS:
        days_in_month = calendar.monthrange(TARGET_YEAR, month)[1]
        month_start = datetime(TARGET_YEAR, month, 1, 0, 0, 0)
        month_end = datetime(TARGET_YEAR, month, days_in_month, 23, 59, 59)
        month_seconds = int((month_end - month_start).total_seconds())

        for g_idx, group in enumerate(ASSIGNMENT_GROUPS):
            group_assignees = ASSIGNEES[group]

            for p_idx, (priority, spec) in enumerate(_PRIORITY_SPECS.items()):
                count = random.randint(*spec["count_range"])

                # Distinct group/month target resolution ratio (drives variable MTTR curves per group)
                wave = 0.5 + 0.34 * math.sin(month * 0.85 + g_idx * 1.15 + p_idx * 0.75)
                target_ratio = min(0.88, max(0.14, wave * 0.65 + random.uniform(0.08, 0.34)))

                # Open incident rate for this (month, group, priority)
                open_months = spec["open_months"]
                if open_months is None or month in open_months:
                    open_lo, open_hi = spec["open_rate_range"]
                    open_rate = random.uniform(open_lo, open_hi)
                else:
                    open_rate = 0.0

                # Intra-month clustering skew for open tickets so monthly Aging varies by group & month
                aging_mode = (month + g_idx + p_idx) % 3
                if aging_mode == 0:
                    open_alpha, open_beta = random.uniform(0.55, 1.0), random.uniform(2.8, 4.5)
                elif aging_mode == 1:
                    open_alpha, open_beta = random.uniform(2.6, 4.4), random.uniform(0.55, 1.0)
                else:
                    open_alpha, open_beta = random.uniform(1.1, 2.2), random.uniform(1.1, 2.2)

                has_breach = month in breach_map[(group, priority)]
                breach_rate = random.uniform(*spec["breach_rate_range"]) if has_breach else 0.0
                guaranteed_open_idx = random.randrange(count) if open_rate > 0.0 else -1
                # Ensure at least 1 breached closed incident when a middle month is flagged
                closed_candidates = [i for i in range(count) if i != guaranteed_open_idx]
                guaranteed_breach_idx = (
                    random.choice(closed_candidates) if has_breach and closed_candidates else -1
                )

                for idx in range(count):
                    is_open = (idx == guaranteed_open_idx) or (open_rate > 0.0 and random.random() < open_rate)
                    category = random.choice(CATEGORIES)
                    assignee = random.choice(group_assignees)

                    if is_open:
                        opened_at = _sample_month_timestamp(month_start, month_seconds, open_alpha, open_beta)
                        status = random.choice(OPEN_STATUSES)
                        closed_at = None
                    else:
                        is_breach = (idx == guaranteed_breach_idx) or (has_breach and random.random() < breach_rate)
                        res_hours = _sample_resolution_hours(spec, target_ratio, is_breach)
                        res_delta = timedelta(hours=res_hours)

                        # Keep closed_date <= Nov 30, 2026 so December 2026 rows are never created
                        max_open_dt = min(month_end, NOV_END - res_delta)
                        if max_open_dt <= month_start:
                            opened_at = month_start
                            closed_at = min(NOV_END, opened_at + res_delta)
                        else:
                            avail_secs = int((max_open_dt - month_start).total_seconds())
                            opened_at = month_start + timedelta(seconds=random.uniform(0, avail_secs))
                            closed_at = opened_at + res_delta
                        status = "Closed"

                    data.append(
                        {
                            "opened_date": opened_at,
                            "closed_date": closed_at,
                            "status": status,
                            "assignment_group": group,
                            "assignee": assignee,
                            "category": category,
                            "priority": priority,
                            "short_description": f"Issue related to {category.lower()} in {group}",
                        }
                    )

    # Sort chronologically by opened_date and assign sequential INC numbers
    data.sort(key=lambda row: row["opened_date"])
    for seq, row in enumerate(data, start=1):
        row["incident_id"] = f"INC{str(seq).zfill(7)}"

    columns = [
        "incident_id",
        "opened_date",
        "closed_date",
        "status",
        "assignment_group",
        "assignee",
        "category",
        "priority",
        "short_description",
    ]
    return pd.DataFrame(data, columns=columns)


def upload_to_bigquery(df: pd.DataFrame) -> None:
    """Create dataset if needed and replace the target BigQuery table."""
    client = bigquery.Client(project=PROJECT_ID)

    dataset_ref = client.dataset(DATASET_ID)
    dataset = bigquery.Dataset(dataset_ref)
    dataset.location = "US"
    client.create_dataset(dataset, exists_ok=True)

    table_ref = dataset_ref.table(TABLE_ID)
    job_config = bigquery.LoadJobConfig(write_disposition="WRITE_TRUNCATE")

    job = client.load_table_from_dataframe(df, table_ref, job_config=job_config)
    job.result()
    print(f"Successfully loaded {len(df)} rows to {PROJECT_ID}.{DATASET_ID}.{TABLE_ID}")


if __name__ == "__main__":
    print("Generating ServiceNow incidents dataset (Jan 2026 - Nov 2026)...")
    df_incidents = generate_incidents()
    print(f"Generated {len(df_incidents)} incident rows across {len(ASSIGNMENT_GROUPS)} assignment groups.")
    upload_to_bigquery(df_incidents)
