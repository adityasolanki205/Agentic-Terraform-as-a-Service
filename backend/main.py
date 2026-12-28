"""Unified FastAPI Backend Server.

Serves two integrated services under a single gateway:
1. Terraform-as-a-Service (/api/taas/*) — Multi-Cloud Infrastructure Studio, Starter + Artifact Code Editor, GCS State
2. Agentic DataOps (/api/dataops/*) — ServiceNow Incident Analytics on BigQuery
"""

import os
import re
import sys
from pathlib import Path
from typing import Literal, Optional
from uuid import uuid4
from dotenv import load_dotenv
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel

# Ensure project root is on sys.path
PROJECT_ROOT = Path(__file__).resolve().parent.parent
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

load_dotenv(PROJECT_ROOT / ".env")

# Preserve regional setting for Terraform GCP resources (default asia-south2),
# while ensuring Vertex AI Gemini API always routes through the 'global' endpoint
# (calling Vertex AI Gemini in asia-south2 returns 501 UNIMPLEMENTED).
_configured_loc = os.getenv("GOOGLE_CLOUD_LOCATION", "asia-south2").strip()
if _configured_loc and _configured_loc.lower() != "global":
    os.environ.setdefault("TAAS_DEFAULT_REGION", _configured_loc)
os.environ["GOOGLE_CLOUD_LOCATION"] = os.getenv("VERTEX_AI_LOCATION", "global")

if not os.getenv("GEMINI_API_KEY"):
    os.environ.setdefault("GOOGLE_GENAI_USE_VERTEXAI", "TRUE")

from taas_agent.tools.tools import (
    ACTIVE_PROVIDER_CONTEXT,
    AWS_ARTIFACTS_DIR,
    GCP_ARTIFACTS_DIR,
    REQUESTS_DIR,
    SUPPORTED_RESOURCES,
    _STARTERS_LAST_ERROR,
    _artifacts_dir_for_provider,
    _dedupe_hcl_blocks,
    _ensure_starters_synced_from_gcs,
    _find_records,
    _normalize_aws_region,
    _now,
    _pull_artifacts_from_gcs,
    _resolve_editor_starter_placeholders,
    _resolve_gcs_storage_context,
    _save_record,
    _starters_gcs_prefix,
    apply_resource,
    generate_resource_files,
    get_request_status,
    list_taas_resources,
    lookup_terraform_docs,
    plan_deactivate_resource,
    plan_deactivate_resources_batch,
    plan_recreate_resource,
    plan_resource,
    read_artifact_code,
    sync_terraform_state,
    update_artifact_code,
    verify_resource,
)
from dataops_agent.agent import chat_with_dataops_agent, reset_dataops_session
from dataops_agent.tools import get_dataops_dashboard_kpis

app = FastAPI(
    title="Terraform-as-a-Service & Agentic DataOps Platform",
    version="1.0.0",
    docs_url="/api/docs",
    openapi_url="/api/openapi.json",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ==============================================================================
# Request / Response Models
# ==============================================================================


class DataOpsChatRequest(BaseModel):
    message: str
    session_id: str = "default"


class DataOpsSessionResetRequest(BaseModel):
    session_id: str = "default"


class TaaSChatRequest(BaseModel):
    message: str
    session_id: str = "default"
    provider: Optional[str] = "gcp"


class ArtifactUpdateRequest(BaseModel):
    file_name: str
    code_content: Optional[str] = None
    resource_address: Optional[str] = None
    resource_block: Optional[str] = None
    provider: Optional[str] = None


class PlanRequest(BaseModel):
    request_id: Optional[str] = None
    file_name: Optional[str] = None
    provider: Optional[str] = None


class ApprovePlanRequest(BaseModel):
    decision: Literal["apply", "dont apply"] = "apply"
    plan_id: Optional[str] = None
    request_id: Optional[str] = None
    plan_sha256: Optional[str] = None
    provider: Optional[str] = None


class ResourceLifecycleRequest(BaseModel):
    project_id: Optional[str] = None
    resource_name: str
    resource_type: Optional[str] = None
    resource_category: Optional[str] = None
    dataset_id: Optional[str] = None
    provider: Optional[str] = None


class BatchDeactivateRequest(BaseModel):
    items: list[ResourceLifecycleRequest]
    project_id: Optional[str] = None
    provider: Optional[str] = None


class DocLookupRequest(BaseModel):
    resource_type: str
    query: Optional[str] = None


# ==============================================================================
# Health Check
# ==============================================================================


@app.on_event("startup")
def seed_gcs_starters_on_startup():
    """Ensure client terraform_starters/ exist in GCS immediately when the backend starts."""
    try:
        _ensure_starters_synced_from_gcs()
    except Exception as exc:
        print(f"[TaaS][Startup Warn] Could not sync starters from GCS: {exc}")


@app.get("/api/health")
def health_check():
    _, bucket_name, clean_project = _resolve_gcs_storage_context()
    prefix = _starters_gcs_prefix(clean_project)
    payload = {
        "status": "ok",
        "services": [
            "Terraform-as-a-Service (Multi-Cloud Infrastructure Studio)",
            "Agentic DataOps (ServiceNow Incident Analytics)",
        ],
        "project_id": clean_project,
        "state_bucket": bucket_name,
        "starters_gcs_uri": f"gs://{bucket_name}/{prefix}" if bucket_name else None,
    }
    if clean_project in _STARTERS_LAST_ERROR:
        payload["starters_sync_error"] = _STARTERS_LAST_ERROR[clean_project]
    return payload


# ==============================================================================
# 1. Agentic DataOps Endpoints
# ==============================================================================


@app.get("/api/dataops/kpis")
def dataops_kpis():
    return get_dataops_dashboard_kpis()


@app.post("/api/dataops/chat")
def dataops_chat(req: DataOpsChatRequest):
    try:
        return chat_with_dataops_agent(message=req.message, session_id=req.session_id)
    except Exception as exc:
        return {
            "status": "ERROR",
            "response": f"Error communicating with Agentic DataOps: {exc}",
        }


@app.post("/api/dataops/session/reset")
def dataops_session_reset(req: DataOpsSessionResetRequest):
    try:
        return reset_dataops_session(session_id=req.session_id)
    except Exception as exc:
        return {"status": "ERROR", "message": str(exc)}


# ==============================================================================
# 2. Terraform-as-a-Service (TaaS) Studio Endpoints
# ==============================================================================

TAAS_CHAT_SYSTEM_INSTRUCTION = """
You are the Terraform-as-a-Service (TaaS) Cloud Infrastructure Assistant.
Help developers provision, customize, plan, deactivate, and recreate multi-cloud (GCP and AWS) infrastructure resources.

Supported resources (starter templates in `terraform_starters/`, created artifacts in `artifacts/<provider>/`, remote state in GCS bucket `taas/<project_id>/<provider>`):
- GCP:
  - Google Cloud BigQuery dataset (`gcp.bigquery_dataset`): `dataset.tf`
  - Google Cloud BigQuery table (`gcp.bigquery_table`): `table.tf` (pass `config={"dataset_id": dataset_id, "schema": schema_json}`)
  - Google Cloud Storage bucket (`gcp.storage_bucket`): `bucket.tf`
  - Google Cloud Pub/Sub topic (`gcp.pubsub_topic`): `topic.tf`
  - Google Cloud Pub/Sub subscription (`gcp.pubsub_subscription`): `subscription.tf` (pass `config={"topic": topic_name}`)
  - Google Compute Engine VM (`gcp.compute_instance`): `compute.tf` (optional `config={"machine_type": "e2-micro", "zone": "asia-south2-a"}`)
  - Google Cloud Run Function (2nd Gen Python Hello World) (`gcp.cloud_run_function`): `function.tf` + `function.py`
  - Google Cloud SQL instance (`gcp.cloud_sql_instance`): `sql.tf` (optional `config={"database_version": "POSTGRES_15", "tier": "db-f1-micro"}`)
- AWS (uses `AWS_ACCESS_KEY_ID` / `AWS_SECRET_ACCESS_KEY` from environment, remote state in GCS `taas/<project_id>/aws`, default region `ap-south-1`):
  - AWS EC2 Instance (`aws.ec2_instance`): `ec2.tf` (optional `config={"instance_type": "t3.micro"}`)
  - Amazon S3 Bucket (`aws.s3_bucket`): `s3.tf` (optional `config={"force_destroy": false}`)
  - AWS Glue Catalog Database (`aws.glue_database`): `glue_database.tf`
  - AWS Glue Catalog Table (`aws.glue_table`): `glue_table.tf` (pass `config={"database_name": db_name, "columns": cols_json}`)
  - Amazon SNS Topic (`aws.sns_topic`): `sns.tf`
  - Amazon SNS Subscription (`aws.sns_subscription`): `sns_subscription.tf` (pass `config={"topic": topic_name_or_arn, "protocol": "email|sqs|https|lambda", "endpoint": "..."}`)

WORKFLOW:
1. CREATE & PLAN:
   - Collect required parameters (default `project_id` for GCS state is `solar-dialect-264808`; default GCP location is `asia-south2`; default AWS region is `ap-south-1`).
   - For BigQuery tables and AWS Glue tables, ask if the user wants to provide a JSON schema/columns list or create without columns.
   - ALWAYS call `generate_resource_files` ONCE to pull from `terraform_starters/`, write the resource block into `artifacts/<provider>/<file>.tf`, and obtain a `request_id` (NEVER call `update_artifact_code` instead of `generate_resource_files` when creating a new resource).
   - If `plan_resource(request_id)` is also called in the same turn (e.g., 1-Click TaaS or when the user asks to create and plan), DO NOT print two separate code blocks. State that the **Terraform Plan is ready**, show the HCL / plan code block **ONLY ONCE** (without `# --- START` / `# --- END` marker comments), and tell the user to use the **Approval Gate (`apply` / `dont apply`)** below to confirm or cancel.
   - CRITICAL APPROVAL RULE: You do NOT have a tool to run `terraform apply`. Never claim a resource was created, applied, or deployed when the user types "apply" or "approve" in chat. Always direct the user to click the **Approval Gate (`apply` / `dont apply`)** buttons shown in the UI below the plan.
   - If only `generate_resource_files` is called without `plan_resource`, show the generated HCL code block once (without `# --- START` / `# --- END` comments) and tell the user they can edit it in the **Code** panel or click **Plan** when ready.
   - When asked how to configure an attribute (e.g. "how to add tags/labels or lifecycle rules"), call `lookup_terraform_docs` (fetches live docs with zero cache) and suggest the HCL snippet.
   - When asked to modify code via chat, call `update_artifact_code`.
   - When `plan_resource(request_id)` is called later by itself, state that the plan is ready, show the concise plan summary block once, and instruct the user to use the **Approval Gate (`apply` / `dont apply`)** below.
2. DELETE / DEACTIVATE:
   - Call `plan_deactivate_resource` to comment out (`#`) the resource block in `artifacts/<provider>/` and generate a destroy plan, or `plan_deactivate_resources_batch` to deactivate multiple resources in a single plan. State that the deactivation plan is ready and show the concise plan summary block only once.
3. RECREATE:
   - Call `plan_recreate_resource` to uncomment the resource block and generate a creation plan.
4. LIST / STATUS & CLOUD CONTEXT:
   - Respect the `[Active Cloud Workspace: <GCP|AWS>]` header on each message.
   - When `AWS` is active, ALWAYS pass `provider="aws"` to `list_taas_resources(provider="aws")` and `read_artifact_code(provider="aws")`, and ONLY discuss AWS resources (EC2, S3, Glue, SNS Topic, SNS Subscription) under AWS Account ID `747332453122` (GCS remote state project `solar-dialect-264808`). NEVER confuse AWS SNS topics with GCP Pub/Sub topics (`error-notification`).
   - When `GCP` is active, pass `provider="gcp"` to `list_taas_resources(provider="gcp")` and `read_artifact_code(provider="gcp")`.
   - Use `list_taas_resources` and `get_request_status`.
"""

TAAS_SAFE_CHAT_TOOLS = [
    generate_resource_files,
    read_artifact_code,
    update_artifact_code,
    lookup_terraform_docs,
    plan_resource,
    plan_deactivate_resource,
    plan_deactivate_resources_batch,
    plan_recreate_resource,
    get_request_status,
    list_taas_resources,
]

_TAAS_SESSIONS: dict[str, object] = {}


def _get_latest_request_info() -> dict:
    """Inspect `.taas/requests` (restoring from GCS if needed) for the most recently updated request record."""
    records = _find_records()
    if not records:
        return {}
    latest = records[0]
    primary_tf = Path(latest.get("primary_tf_file", "")).name if latest.get("primary_tf_file") else None
    latest_rtype = latest.get("resource_type") or ""
    latest_provider = latest.get("provider") or SUPPORTED_RESOURCES.get(latest_rtype, {}).get(
        "provider", "aws" if latest_rtype.startswith("aws.") else "gcp"
    )
    pending_plan = None
    if latest.get("status") == "AWAITING_APPROVAL":
        scope_label = (
            f"AWS 747332453122 ({latest.get('location') or 'ap-south-1'})"
            if latest_provider == "aws"
            else latest.get("project_id")
        )
        if latest.get("is_batch"):
            batch_names = [it.get("resource_name", "") for it in (latest.get("batch_items") or []) if it.get("resource_name")]
            names_preview = ", ".join(batch_names[:4]) + ("..." if len(batch_names) > 4 else "")
            summary_line = (
                f"DEACTIVATE {len(latest.get('batch_items') or [])} {latest_provider.upper()} resources "
                f"({names_preview}) in {scope_label}"
            )
        else:
            summary_line = (
                f"{latest.get('action', 'CREATE')} {latest.get('resource_type')} "
                f"'{latest.get('resource_name')}' in {scope_label}"
            )
        pending_plan = {
            "plan_id": latest["request_id"],
            "request_id": latest["request_id"],
            "plan_sha256": latest.get("plan_sha256", ""),
            "status": "AWAITING_APPROVAL",
            "action": latest.get("action", "CREATE"),
            "is_batch": bool(latest.get("is_batch")),
            "batch_count": len(latest.get("batch_items") or []),
            "resource_type": latest.get("resource_type"),
            "resource_name": latest.get("resource_name"),
            "project_id": latest.get("project_id"),
            "provider": latest_provider,
            "plan_summary": summary_line,
            "plan_output": (latest.get("plan_summary") or "")[:15000],
        }
    return {
        "latest_request_id": latest.get("request_id"),
        "latest_status": latest.get("status"),
        "status_message": latest.get("status_message"),
        "latest_updated_at": latest.get("updated_at"),
        "active_file": primary_tf,
        "active_provider": latest_provider,
        "pending_plan": pending_plan,
        "pending_approval": pending_plan,
    }


def _infer_provider(
    file_name: Optional[str] = None,
    resource_type: Optional[str] = None,
    resource_category: Optional[str] = None,
    explicit: Optional[str] = None,
) -> str:
    """Resolve cloud provider ('gcp' or 'aws') from explicit param or resource/file cues."""
    if file_name and Path(file_name.strip()).name in (
        "ec2.tf",
        "s3.tf",
        "glue_database.tf",
        "glue_table.tf",
        "sns.tf",
        "sns_subscription.tf",
    ):
        return "aws"
    if resource_category and resource_category.strip().lower() in (
        "ec2_instance",
        "ec2",
        "s3_bucket",
        "s3",
        "glue_database",
        "glue_table",
        "sns_topic",
        "sns_subscription",
        "sns",
    ):
        return "aws"
    if resource_type and resource_type.strip().lower().startswith("aws"):
        return "aws"
    clean = (explicit or "").strip().lower()
    return "aws" if clean == "aws" else "gcp"


def _ensure_request_record_for_file(
    file_name: str, provider: Optional[str] = None
) -> tuple[Optional[str], Optional[str]]:
    """Ensure a valid request record in `.taas/requests` exists for the selected right-panel file.

    Returns:
        (request_id, error_message) — never falls back to an unrelated previous file's request.
    """
    target_file = "function.tf" if file_name == "function.py" else file_name

    file_to_rtype = {
        "bucket.tf": "gcp.storage_bucket",
        "dataset.tf": "gcp.bigquery_dataset",
        "table.tf": "gcp.bigquery_table",
        "topic.tf": "gcp.pubsub_topic",
        "subscription.tf": "gcp.pubsub_subscription",
        "compute.tf": "gcp.compute_instance",
        "function.tf": "gcp.cloud_run_function",
        "sql.tf": "gcp.cloud_sql_instance",
        "ec2.tf": "aws.ec2_instance",
        "s3.tf": "aws.s3_bucket",
        "glue_database.tf": "aws.glue_database",
        "glue_table.tf": "aws.glue_table",
        "sns.tf": "aws.sns_topic",
        "sns_subscription.tf": "aws.sns_subscription",
    }
    rtype = file_to_rtype.get(target_file)
    if not rtype:
        return None, (
            f"'{file_name}' is a shared configuration file, not a resource file. "
            "Select a resource file (e.g. ec2.tf, compute.tf, function.tf, sql.tf, bucket.tf) or use 1-Click TaaS."
        )

    prov = SUPPORTED_RESOURCES.get(rtype, {}).get("provider", _infer_provider(file_name=target_file, explicit=provider))
    _pull_artifacts_from_gcs(prov)
    artifacts_dir = _artifacts_dir_for_provider(prov)
    tf_path = artifacts_dir / target_file
    if not tf_path.is_file():
        starter_info = read_artifact_code(file_name=target_file, provider=prov)
        starter_text = (starter_info.get("files") or {}).get(target_file) or ""
        if not starter_text.strip():
            return None, (
                f"No generated resource or starter template found for 'artifacts/{prov}/{target_file}'. "
                "Create one via 1-Click TaaS / Chat first."
            )
        save_res = update_artifact_code(
            file_name=target_file,
            code_content=starter_text,
            provider=prov,
        )
        if save_res.get("status") != "SUCCESS" or not tf_path.is_file():
            return None, save_res.get("message") or (
                f"Could not initialize 'artifacts/{prov}/{target_file}' from starter template."
            )

    project_id = os.getenv("GOOGLE_CLOUD_PROJECT", "solar-dialect-264808").strip()
    if prov == "aws":
        location = _normalize_aws_region(os.getenv("AWS_DEFAULT_REGION") or "ap-south-1")
    else:
        location = os.getenv("TAAS_DEFAULT_REGION", "asia-south2").strip()
        if location.lower() == "global":
            location = "asia-south2"

    raw_text = tf_path.read_text(encoding="utf-8")
    text = _resolve_editor_starter_placeholders(target_file, raw_text, project_id, location)
    text = _dedupe_hcl_blocks(text)
    if text != raw_text:
        update_artifact_code(file_name=target_file, code_content=text, provider=prov)
        text = tf_path.read_text(encoding="utf-8")

    # 1. Check if the user commented out an active resource block in this file (e.g. via Ctrl + /)
    active_list = list_taas_resources(project_id=project_id, include_deactivated=False, provider=prov).get("resources", [])
    active_names_in_cat = {
        r.get("resource_name"): r for r in active_list if r.get("resource_type") == rtype
    }
    commented_matches = list(
        re.finditer(r'^\s*#\s*resource\s+"([a-zA-Z0-9_]+)"\s+"([a-zA-Z0-9_]+)"', text, re.MULTILINE)
    )
    for cm in reversed(commented_matches):
        c_hcl_type, c_tf_name = cm.group(1), cm.group(2)
        if c_tf_name == "requested":
            continue
        matched_res_name = None
        for r_name in active_names_in_cat:
            if r_name == c_tf_name or re.sub(r"[^A-Za-z0-9_]", "_", r_name.lower()) == c_tf_name.lower():
                matched_res_name = r_name
                break
        if matched_res_name:
            req_id = str(uuid4())
            expected_address = f"{c_hcl_type}.{c_tf_name}"
            deact_cfg = dict(active_names_in_cat[matched_res_name].get("resource_config") or {})
            if rtype == "aws.sns_subscription" and not deact_cfg:
                c_slice = text[cm.start() : cm.start() + 600]
                for attr_k in ("topic_arn", "protocol", "endpoint"):
                    am = re.search(rf'^\s*#?\s*{attr_k}\s*=\s*"([^"]+)"', c_slice, re.MULTILINE)
                    if am:
                        deact_cfg[attr_k] = am.group(1).strip()
            record = {
                "request_id": req_id,
                "action": "DEACTIVATE",
                "provider": prov,
                "resource_type": rtype,
                "resource_name": matched_res_name,
                "project_id": project_id,
                "location": active_names_in_cat[matched_res_name].get("location") or location,
                "resource_config": deact_cfg,
                "artifact_directory": str(artifacts_dir.resolve()),
                "primary_tf_file": str(tf_path.resolve()),
                "expected_address": expected_address,
                "tf_resource_name": c_tf_name,
                "status": "ARTIFACTS_READY",
                "status_message": f"Deactivation block '{expected_address}' ready for planning in {target_file}.",
                "created_at": _now(),
                "updated_at": _now(),
            }
            _save_record(record)
            return req_id, None

    # 2. Check active non-commented resource blocks
    active_non_comment_lines = "\n".join(
        ln for ln in text.splitlines() if not ln.lstrip().startswith("#")
    )
    if "var.resource_config" in active_non_comment_lines:
        return None, (
            f"'{target_file}' still contains starter placeholder(s) `var.resource_config[...]`. "
            "Replace the placeholder with a concrete resource name (and save), or create the resource via 1-Click TaaS / Chat."
        )

    matches = [
        m
        for m in re.finditer(r'^\s*resource\s+"([a-zA-Z0-9_]+)"\s+"([a-zA-Z0-9_]+)"', text, re.MULTILINE)
        if m.group(2) != "requested"
    ]
    if not matches:
        return None, (
            f"No concrete resource block found in 'artifacts/{prov}/{target_file}'. "
            "Rename the starter resource block from \"requested\" (and replace placeholders) or use 1-Click TaaS."
        )

    # Prefer newly added / not-yet-active resource blocks in this file
    target_match = matches[-1]
    for m in reversed(matches):
        cand_name = m.group(2)
        if cand_name not in active_names_in_cat and all(
            re.sub(r"[^A-Za-z0-9_]", "_", k.lower()) != cand_name.lower() for k in active_names_in_cat
        ):
            target_match = m
            break

    hcl_type, tf_name = target_match.group(1), target_match.group(2)
    expected_address = f"{hcl_type}.{tf_name}"

    # Extract slice covering just the selected resource block
    next_res = re.search(r'^\s*resource\s+"', text[target_match.end() :], re.MULTILINE)
    block_slice = text[target_match.start() : target_match.end() + next_res.start()] if next_res else text[target_match.start() :]

    name_match = re.search(r'(?:Name|name|bucket|dataset_id|table_id|endpoint)\s*=\s*"([^"]+)"', block_slice)
    cloud_name = name_match.group(1) if name_match else tf_name
    cloud_name = cloud_name.replace("${var.project_id}", project_id).replace("${var.location}", location)

    loc_match = re.search(r'^\s*(?:zone|region|aws_region|location)\s*=\s*"([^"]+)"', block_slice, re.MULTILINE)
    block_location = loc_match.group(1) if loc_match else location
    block_location = block_location.replace("${var.location}", location)

    parsed_config: dict = {}
    if rtype == "aws.sns_subscription":
        t_arn_m = re.search(r'^\s*topic_arn\s*=\s*"([^"]+)"', block_slice, re.MULTILINE)
        proto_m = re.search(r'^\s*protocol\s*=\s*"([^"]+)"', block_slice, re.MULTILINE)
        endp_m = re.search(r'^\s*endpoint\s*=\s*"([^"]+)"', block_slice, re.MULTILINE)
        if t_arn_m:
            parsed_config["topic_arn"] = t_arn_m.group(1).strip()
        if proto_m:
            parsed_config["protocol"] = proto_m.group(1).strip()
        if endp_m:
            parsed_config["endpoint"] = endp_m.group(1).strip()

    # Reuse existing ARTIFACTS_READY record if it already points to this exact address & file
    info = _get_latest_request_info()
    if (
        info.get("latest_request_id")
        and info.get("latest_status") == "ARTIFACTS_READY"
        and info.get("active_file") == target_file
        and info.get("active_provider") == prov
    ):
        return info["latest_request_id"], None

    request_id = str(uuid4())
    record = {
        "request_id": request_id,
        "action": "CREATE",
        "provider": prov,
        "resource_type": rtype,
        "resource_name": cloud_name,
        "project_id": project_id,
        "location": block_location,
        "resource_config": parsed_config,
        "artifact_directory": str(artifacts_dir.resolve()),
        "primary_tf_file": str(tf_path.resolve()),
        "expected_address": expected_address,
        "tf_resource_name": tf_name,
        "status": "ARTIFACTS_READY",
        "status_message": f"Resource block '{expected_address}' ready for planning in {target_file}.",
        "created_at": _now(),
        "updated_at": _now(),
    }
    _save_record(record)
    return request_id, None


def _extract_gemini_text(response) -> str:
    """Safely extract non-thought text from a google-genai response."""
    if response is None:
        return ""
    try:
        txt = response.text
        if txt and txt.strip():
            return txt.strip()
    except Exception:
        pass
    parts_txt = []
    try:
        for cand in getattr(response, "candidates", None) or []:
            content = getattr(cand, "content", None)
            for part in getattr(content, "parts", None) or []:
                if getattr(part, "thought", False):
                    continue
                pt = getattr(part, "text", None)
                if pt:
                    parts_txt.append(pt)
    except Exception:
        pass
    return "\n".join(parts_txt).strip()


def _describe_empty_response(response) -> str:
    """Build diagnostic context when Gemini returns no text."""
    try:
        cands = getattr(response, "candidates", None) or []
        if not cands:
            return "no candidates returned"
        finish_reason = getattr(cands[0], "finish_reason", None)
        fcalls = getattr(response, "function_calls", None) or []
        return f"finish_reason={finish_reason}, pending_function_calls={len(fcalls)}"
    except Exception:
        return "empty response"


@app.post("/api/taas/chat")
def taas_chat(req: TaaSChatRequest):
    try:
        from google import genai
        from google.genai import types

        api_key = os.getenv("GEMINI_API_KEY")
        project = (
            os.getenv("GOOGLE_CLOUD_PROJECT")
            or os.getenv("PROJECT_ID")
            or "solar-dialect-264808"
        )
        preferred_model = os.getenv("TAAS_MODEL", "gemini-3.5-flash-lite")

        chat_config = types.GenerateContentConfig(
            system_instruction=TAAS_CHAT_SYSTEM_INSTRUCTION,
            tools=TAAS_SAFE_CHAT_TOOLS,
            temperature=0.1,
            automatic_function_calling=types.AutomaticFunctionCallingConfig(
                maximum_remote_calls=12
            ),
        )

        # Vertex AI Gemini models (especially gemini-3.5-flash-lite & gemini-2.5-flash)
        # require 'global' or 'us-central1' (regional endpoints like asia-south2 return 501 UNIMPLEMENTED).
        candidates = [
            ("global", preferred_model),
            ("global", "gemini-2.5-flash"),
            ("us-central1", "gemini-2.5-flash"),
            ("global", "gemini-2.0-flash"),
            ("us-central1", "gemini-2.0-flash"),
        ]

        active_prov = _infer_provider(explicit=req.provider)
        aws_region = _normalize_aws_region(os.getenv("AWS_DEFAULT_REGION") or "ap-south-1")
        gcp_region = os.getenv("TAAS_DEFAULT_REGION", "asia-south2").strip()
        ctx_banner = (
            f"[Active Cloud Workspace: AWS | AWS Account ID: 747332453122 | Default Region: {aws_region} | GCS State Project: {project}]"
            if active_prov == "aws"
            else f"[Active Cloud Workspace: GCP | GCP Project: {project} | Default Region: {gcp_region}]"
        )
        agent_message = f"{ctx_banner}\n{req.message}"
        before_info = _get_latest_request_info()
        before_marker = (before_info.get("latest_request_id"), before_info.get("latest_updated_at"))
        art_dir = _artifacts_dir_for_provider(active_prov)
        before_tf_mtimes = (
            {p.name: p.stat().st_mtime for p in art_dir.glob("*.tf")}
            if art_dir.exists()
            else {}
        )

        response = None
        response_text = ""
        last_err = None
        ctx_token = ACTIVE_PROVIDER_CONTEXT.set(active_prov)
        try:
            if req.session_id in _TAAS_SESSIONS:
                try:
                    cand_resp = _TAAS_SESSIONS[req.session_id].send_message(agent_message)
                    cand_text = _extract_gemini_text(cand_resp)
                    cur_info = _get_latest_request_info()
                    cur_marker = (cur_info.get("latest_request_id"), cur_info.get("latest_updated_at"))
                    if cand_text or cur_marker != before_marker:
                        response = cand_resp
                        response_text = cand_text
                    else:
                        diag = _describe_empty_response(cand_resp)
                        print(f"[TaaS][Chat Warn] Existing session returned empty output ({diag}); retrying fresh session.")
                        _TAAS_SESSIONS.pop(req.session_id, None)
                        last_err = RuntimeError(f"Model returned empty output ({diag}).")
                except Exception as session_err:
                    last_err = session_err
                    _TAAS_SESSIONS.pop(req.session_id, None)

            if response is None:
                for loc, mdl in candidates:
                    try:
                        if api_key:
                            client = genai.Client(api_key=api_key)
                        else:
                            client = genai.Client(vertexai=True, project=project, location=loc)
                        chat_session = client.chats.create(model=mdl, config=chat_config)
                        cand_resp = chat_session.send_message(agent_message)
                        cand_text = _extract_gemini_text(cand_resp)
                        cur_info = _get_latest_request_info()
                        cur_marker = (cur_info.get("latest_request_id"), cur_info.get("latest_updated_at"))
                        if not cand_text and cur_marker == before_marker:
                            diag = _describe_empty_response(cand_resp)
                            print(f"[TaaS][Chat Warn] {mdl} ({loc}) returned empty output ({diag}); trying next candidate.")
                            last_err = RuntimeError(f"{mdl} ({loc}) returned empty output ({diag}).")
                            continue
                        response = cand_resp
                        response_text = cand_text
                        _TAAS_SESSIONS[req.session_id] = chat_session
                        break
                    except Exception as attempt_err:
                        print(f"[TaaS][Chat Warn] {mdl} ({loc}) failed: {attempt_err}")
                        last_err = attempt_err
                        continue
        finally:
            ACTIVE_PROVIDER_CONTEXT.reset(ctx_token)

        if response is None:
            raise last_err or RuntimeError("All Gemini model endpoints failed.")

        req_info = _get_latest_request_info()
        after_marker = (req_info.get("latest_request_id"), req_info.get("latest_updated_at"))
        request_changed = after_marker != before_marker and bool(req_info.get("latest_request_id"))
        prov = (
            req_info.get("active_provider")
            if request_changed and req_info.get("active_provider")
            else active_prov
        )
        if not request_changed and req_info.get("active_provider") != prov:
            req_info = {
                **req_info,
                "active_provider": prov,
                "active_file": None,
                "pending_plan": None,
                "pending_approval": None,
            }

        # Guard: if Gemini modified a .tf file via update_artifact_code without creating a request,
        # or created ARTIFACTS_READY without calling plan_resource, ensure a real Terraform plan runs.
        claims_plan = bool(re.search(r"Approval Gate|Plan:\s*\d+\s+to\s+add|plan is ready", response_text, re.IGNORECASE))
        wants_plan = claims_plan or "plan" in req.message.lower()

        if not request_changed and not req_info.get("pending_plan") and wants_plan and art_dir.exists():
            changed_tf = [
                p.name
                for p in sorted(art_dir.glob("*.tf"))
                if p.name not in ("main.tf", "variables.tf")
                and p.stat().st_mtime != before_tf_mtimes.get(p.name)
            ]
            if changed_tf:
                ensured_id, ensure_err = _ensure_request_record_for_file(changed_tf[-1], active_prov)
                if ensured_id:
                    req_info = _get_latest_request_info()
                    request_changed = True
                elif ensure_err:
                    print(f"[TaaS][Chat AutoPlan Warn] {ensure_err}")

        if request_changed and req_info.get("latest_status") == "ARTIFACTS_READY" and wants_plan:
            plan_res = plan_resource(req_info["latest_request_id"])
            req_info = _get_latest_request_info()
            if plan_res.get("status") != "AWAITING_APPROVAL":
                response_text = (
                    f"### Plan Status: `{plan_res.get('status', 'ERROR')}`\n\n"
                    f"{plan_res.get('message', 'Terraform plan could not be prepared.')}"
                )
        elif request_changed and req_info.get("latest_status") in ("PLAN_FAILED", "BLOCKED_PLAN"):
            response_text = (
                f"### Plan Status: `{req_info.get('latest_status')}`\n\n"
                f"{req_info.get('status_message') or 'Terraform plan failed. Check the Code tab and try running Plan.'}"
            )
        elif not req_info.get("pending_plan") and claims_plan and req.session_id in _TAAS_SESSIONS:
            ctx_retry_tok = ACTIVE_PROVIDER_CONTEXT.set(prov)
            try:
                retry_resp = _TAAS_SESSIONS[req.session_id].send_message(
                    f"[SYSTEM GUARD]: No AWAITING_APPROVAL plan exists in backend state yet (request_changed={request_changed}, "
                    f"latest_status={req_info.get('latest_status')}). You MUST actually invoke `generate_resource_files` and `plan_resource` tools "
                    "instead of writing plan output from memory. Call the tools now."
                )
                retry_text = _extract_gemini_text(retry_resp)
                req_info = _get_latest_request_info()
                after_marker = (req_info.get("latest_request_id"), req_info.get("latest_updated_at"))
                request_changed = after_marker != before_marker and bool(req_info.get("latest_request_id"))
                if request_changed and req_info.get("latest_status") == "ARTIFACTS_READY":
                    plan_res = plan_resource(req_info["latest_request_id"])
                    req_info = _get_latest_request_info()
                    if plan_res.get("status") != "AWAITING_APPROVAL":
                        retry_text = (
                            f"### Plan Status: `{plan_res.get('status', 'ERROR')}`\n\n"
                            f"{plan_res.get('message', 'Terraform plan could not be prepared.')}"
                        )
                if retry_text:
                    response_text = retry_text
            except Exception as retry_err:
                print(f"[TaaS][Chat Guard Warn] Retry failed: {retry_err}")
            finally:
                ACTIVE_PROVIDER_CONTEXT.reset(ctx_retry_tok)

            if not req_info.get("pending_plan") and re.search(r"Approval Gate|Plan:\s*\d+\s+to\s+add", response_text, re.IGNORECASE):
                response_text = (
                    f"⚠️ No Terraform plan reached `AWAITING_APPROVAL` (latest backend status: `{req_info.get('latest_status')}` — "
                    f"{req_info.get('status_message') or 'no request generated'}).\n\n"
                    "Please click **Save to Artifacts** and then **Plan** in the right-hand **Code** panel."
                )

        if not response_text:
            if req_info.get("pending_plan"):
                pp = req_info["pending_plan"]
                plan_preview = (pp.get("plan_output") or pp.get("plan_summary") or "").strip()
                response_text = (
                    f"### Terraform Plan Ready (`{(pp.get('plan_id') or '')[:8]}`)\n\n"
                    f"```hcl\n{plan_preview}\n```\n\n"
                    "Use the **Approval Gate** below to select **`apply`** or **`dont apply`**."
                )
            elif request_changed:
                response_text = (
                    f"Artifacts updated in `{req_info.get('active_file') or 'artifacts'}` "
                    f"(status: `{req_info.get('latest_status')}`). Click **Plan** in the right panel to continue."
                )
            else:
                response_text = "No response was generated by the model. Please try rephrasing your request."
        artifacts_data = read_artifact_code(provider=prov)

        return {
            "status": "SUCCESS",
            "provider": prov,
            "response": response_text,
            "files": artifacts_data.get("file_details", {}),
            "raw_files": artifacts_data.get("files", {}),
            **req_info,
        }
    except Exception as exc:
        return {
            "status": "ERROR",
            "response": f"⚠️ Error in TaaS Agent: {exc}",
        }


@app.get("/api/taas/artifacts")
def get_artifacts(file_name: Optional[str] = None, sync: bool = False, provider: str = "gcp"):
    prov = _infer_provider(file_name=file_name, explicit=provider)
    sync_info = {}
    if sync:
        try:
            sync_info = sync_terraform_state(provider=prov)
        except Exception as exc:
            sync_info = {"status": "SYNC_WARNING", "message": str(exc)}
    res = read_artifact_code(file_name=file_name, provider=prov)
    req_info = _get_latest_request_info()
    return {
        **res,
        "provider": prov,
        "files": res.get("file_details", {}),
        "raw_files": res.get("files", {}),
        "sync_result": sync_info,
        **req_info,
    }


@app.post("/api/taas/sync")
@app.get("/api/taas/sync")
def trigger_state_sync(project_id: Optional[str] = None, provider: str = "gcp"):
    prov = _infer_provider(explicit=provider)
    sync_res = sync_terraform_state(project_id=project_id, provider=prov)
    res = read_artifact_code(provider=prov)
    req_info = _get_latest_request_info()
    return {
        **res,
        "provider": prov,
        "files": res.get("file_details", {}),
        "raw_files": res.get("files", {}),
        "sync_result": sync_res,
        **req_info,
    }


@app.post("/api/taas/artifacts/update")
@app.put("/api/taas/artifacts")
def save_artifact(req: ArtifactUpdateRequest):
    prov = _infer_provider(file_name=req.file_name, explicit=req.provider)
    res = update_artifact_code(
        file_name=req.file_name,
        code_content=req.code_content,
        resource_address=req.resource_address,
        resource_block=req.resource_block,
        provider=prov,
    )
    all_data = read_artifact_code(provider=prov)
    req_info = _get_latest_request_info()
    return {
        **res,
        "provider": prov,
        "files": all_data.get("file_details", {}),
        "raw_files": all_data.get("files", {}),
        **req_info,
    }


@app.post("/api/taas/plan")
def trigger_plan(req: Optional[PlanRequest] = None):
    request_id = req.request_id if req and req.request_id else None
    file_name = req.file_name if req and req.file_name else "bucket.tf"
    prov = _infer_provider(file_name=file_name, explicit=req.provider if req else None)
    resolve_err = None
    if not request_id:
        request_id, resolve_err = _ensure_request_record_for_file(file_name, provider=prov)
    if not request_id:
        return {
            "status": "ERROR",
            "message": resolve_err or (
                "No generated resource request found to plan. "
                "Generate a resource via chat/1-Click TaaS or save a valid resource block in the editor first."
            ),
        }

    res = plan_resource(request_id=request_id)
    req_info = _get_latest_request_info()
    return {
        **res,
        "plan_id": request_id,
        "plan_output": res.get("plan_summary", ""),
        "details": res.get("message", ""),
        **req_info,
    }


def _run_post_decision_sync(provider: str = "gcp") -> dict:
    """Sync local artifacts/<provider>/*.tf and registry with remote GCS state after approve/cancel."""
    prov = _infer_provider(explicit=provider)
    try:
        sync_res = sync_terraform_state(provider=prov)
    except Exception as exc:
        sync_res = {"status": "SYNC_WARNING", "message": str(exc)}
    artifacts = read_artifact_code(provider=prov)
    return {
        "provider": prov,
        "sync_result": sync_res,
        "files": artifacts.get("file_details", {}),
        "raw_files": artifacts.get("files", {}),
    }


@app.post("/api/taas/approve")
@app.post("/api/taas/apply")
async def trigger_apply(req: ApprovePlanRequest):
    info = _get_latest_request_info()
    pending = info.get("pending_plan") or {}
    request_id = req.request_id or req.plan_id or pending.get("request_id") or info.get("latest_request_id")
    plan_sha256 = req.plan_sha256 or pending.get("plan_sha256", "")

    if not request_id:
        return {"status": "ERROR", "message": "No pending plan found to approve."}

    prov = _infer_provider(
        resource_type=pending.get("resource_type") if pending.get("request_id") == request_id else None,
        explicit=req.provider or info.get("active_provider"),
    )

    apply_res = apply_resource(
        request_id=request_id,
        plan_sha256=plan_sha256,
        confirmation=req.decision,
    )
    if req.decision == "dont apply":
        sync_payload = _run_post_decision_sync(provider=prov)
        return {
            "status": "CANCELLED",
            "plan_id": request_id,
            "message": apply_res.get("message", "Plan cancelled."),
            **sync_payload,
        }

    if apply_res.get("status") not in ("APPLIED", "DEACTIVATED"):
        sync_payload = _run_post_decision_sync(provider=prov)
        return {
            "status": apply_res.get("status", "ERROR"),
            "plan_id": request_id,
            "message": apply_res.get("message", "Terraform apply failed."),
            "details": apply_res.get("apply_summary", ""),
            **sync_payload,
        }

    verify_res = await verify_resource(request_id=request_id)
    sync_payload = _run_post_decision_sync(provider=prov)
    return {
        "status": "SUCCESS",
        "plan_id": request_id,
        "request_id": request_id,
        "active_file": pending.get("active_file") or info.get("active_file"),
        "apply_output": apply_res.get("apply_summary", ""),
        "verify_result": verify_res,
        "message": verify_res.get("message") or apply_res.get("message"),
        **sync_payload,
    }


@app.get("/api/taas/resources")
def get_resources(
    project_id: Optional[str] = None, sync: bool = False, provider: Optional[str] = None
):
    prov_filter = provider.strip().lower() if provider else None
    if sync:
        try:
            sync_terraform_state(project_id=project_id, provider=prov_filter or "all")
        except Exception as exc:
            print(f"[TaaS][Resources Sync Warn] {exc}")
    raw = list_taas_resources(project_id=project_id, include_deactivated=True, provider=prov_filter)
    items = raw.get("resources", [])
    active_by_cat: dict[str, list] = {
        "storage_bucket": [],
        "bigquery_dataset": [],
        "bigquery_table": [],
        "compute_instance": [],
        "cloud_run_function": [],
        "cloud_sql_instance": [],
        "pubsub_topic": [],
        "pubsub_subscription": [],
        "ec2_instance": [],
        "s3_bucket": [],
        "glue_database": [],
        "glue_table": [],
        "sns_topic": [],
        "sns_subscription": [],
    }
    deactivated_by_cat: dict[str, list] = {
        "storage_bucket": [],
        "bigquery_dataset": [],
        "bigquery_table": [],
        "compute_instance": [],
        "cloud_run_function": [],
        "cloud_sql_instance": [],
        "pubsub_topic": [],
        "pubsub_subscription": [],
        "ec2_instance": [],
        "s3_bucket": [],
        "glue_database": [],
        "glue_table": [],
        "sns_topic": [],
        "sns_subscription": [],
    }
    active_count = 0

    for item in items:
        rtype = item.get("resource_type", "")
        short_cat = rtype.split(".", 1)[-1]
        entry = {
            "project_id": item.get("project_id"),
            "provider": item.get("provider", "gcp"),
            "resource_type": rtype,
            "cloud_name": item.get("resource_name"),
            "tf_name": item.get("resource_name"),
            "location": item.get("location"),
            "dataset_id": item.get("dataset_id") or item.get("database_name"),
            "database_name": item.get("database_name"),
            "address": f"{rtype} ({item.get('resource_name')})",
            "status": item.get("status"),
            "deactivated_at": item.get("last_updated"),
        }
        if item.get("status") in ("READY", "APPLIED"):
            active_by_cat.setdefault(short_cat, []).append(entry)
            active_count += 1
        else:
            deactivated_by_cat.setdefault(short_cat, []).append(entry)

    return {
        "status": "SUCCESS",
        "provider": prov_filter or "all",
        "active": active_by_cat,
        "deactivated": deactivated_by_cat,
        "active_count": active_count,
        "raw_resources": items,
    }


@app.post("/api/taas/resources/deactivate")
@app.post("/api/taas/deactivate")
def trigger_deactivate(req: ResourceLifecycleRequest):
    project_id = req.project_id or os.getenv("GOOGLE_CLOUD_PROJECT", "solar-dialect-264808")
    prov = _infer_provider(
        resource_type=req.resource_type,
        resource_category=req.resource_category,
        explicit=req.provider,
    )
    rtype = req.resource_type or (
        f"{prov}.{req.resource_category}" if req.resource_category else "gcp.storage_bucket"
    )
    res = plan_deactivate_resource(
        project_id=project_id,
        resource_name=req.resource_name,
        resource_type=rtype,
        dataset_id=req.dataset_id,
    )
    artifacts_data = read_artifact_code(provider=prov)
    req_info = _get_latest_request_info()
    return {
        **res,
        "provider": prov,
        "files": artifacts_data.get("file_details", {}),
        **req_info,
    }


@app.post("/api/taas/resources/deactivate-batch")
@app.post("/api/taas/deactivate-batch")
def trigger_deactivate_batch(req: BatchDeactivateRequest):
    default_project = req.project_id or os.getenv("GOOGLE_CLOUD_PROJECT", "solar-dialect-264808")
    first_item = req.items[0] if req.items else None
    prov = _infer_provider(
        resource_type=first_item.resource_type if first_item else None,
        resource_category=first_item.resource_category if first_item else None,
        explicit=req.provider or (first_item.provider if first_item else None),
    )
    payload_items = [
        {
            "project_id": item.project_id or default_project,
            "resource_name": item.resource_name,
            "resource_type": item.resource_type,
            "resource_category": item.resource_category,
            "dataset_id": item.dataset_id,
        }
        for item in req.items
    ]
    res = plan_deactivate_resources_batch(
        items=payload_items,
        project_id=default_project,
        provider=prov,
    )
    artifacts_data = read_artifact_code(provider=prov)
    req_info = _get_latest_request_info()
    return {
        **res,
        "provider": prov,
        "files": artifacts_data.get("file_details", {}),
        **req_info,
    }


@app.post("/api/taas/resources/reactivate")
@app.post("/api/taas/recreate")
def trigger_recreate(req: ResourceLifecycleRequest):
    project_id = req.project_id or os.getenv("GOOGLE_CLOUD_PROJECT", "solar-dialect-264808")
    prov = _infer_provider(
        resource_type=req.resource_type,
        resource_category=req.resource_category,
        explicit=req.provider,
    )
    rtype = req.resource_type or (
        f"{prov}.{req.resource_category}" if req.resource_category else "gcp.storage_bucket"
    )
    res = plan_recreate_resource(
        project_id=project_id,
        resource_name=req.resource_name,
        resource_type=rtype,
        dataset_id=req.dataset_id,
    )
    artifacts_data = read_artifact_code(provider=prov)
    req_info = _get_latest_request_info()
    return {
        **res,
        "provider": prov,
        "files": artifacts_data.get("file_details", {}),
        **req_info,
    }


@app.post("/api/taas/docs")
def search_docs(req: DocLookupRequest):
    res = lookup_terraform_docs(resource_type=req.resource_type, query=req.query)
    return {
        **res,
        "registry_url": res.get("documentation_url"),
        "suggested_hcl_snippet": res.get("suggested_code"),
        "matched_argument_documentation": [
            f"**`{a['name']}`**: {a['description']}" for a in res.get("matched_arguments", [])
        ],
    }


# Serve React static build if available
FRONTEND_DIST = PROJECT_ROOT / "frontend" / "dist"
if FRONTEND_DIST.is_dir():
    app.mount("/", StaticFiles(directory=str(FRONTEND_DIST), html=True), name="frontend")


if __name__ == "__main__":
    import uvicorn

    port = int(os.getenv("PORT", "8000"))
    uvicorn.run("backend.main:app", host="0.0.0.0", port=port, reload=True)
