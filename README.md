# Agentic Terraform-as-a-Service (TaaS)

**Agentic Terraform-as-a-Service (TaaS)** is an **AI-powered, multi-cloud infrastructure provisioning workspace** designed for Cloud Platform Engineers and SREs. It combines **Google Agent Development Kit (ADK)**, **Vertex AI Gemini**, **deterministic Terraform pipelines**, **versioned remote state on Google Cloud Storage (GCS)**, and an interactive **React + FastAPI Studio UI** to provision, customize, verify, deactivate, and recreate **GCP and AWS** infrastructure safely. Alongside TaaS Studio, the platform integrates **Agentic DataOps** (ServiceNow ITSM analytics on BigQuery) inside one web workspace.

## Key Features

- Multi-Cloud Declarative Provisioning across **GCP (8 resources)** and **AWS (6 resources)**
- **1-Click TaaS** Sidebar Catalog + Free-Form Conversational Agent in Studio UI
- Strict Guardrails: Reviewed Starter Templates (`terraform_starters/`), **AST Plan Inspection**, and Cryptographic **SHA-256 Approval Gate**
- Interactive **Pre-Plan Code Editor** with Starter Reset, `terraform fmt`, and Live HashiCorp Docs Lookup (`lookup_terraform_docs`)
- Non-Destructive Lifecycle Management: Comment-Out (`#`) Deactivation & 1-Click Recreation while Preserving Configuration History
- Isolated Provider Workspaces (`artifacts/gcp/` & `artifacts/aws/`) Backed by Versioned GCS Remote State
- Post-Apply Live Cloud Verification via **GCP REST APIs** (`google.auth`) and **AWS SDK** (`boto3`) with Remote State Fallback
- Unified Web Gateway Including **Terraform-as-a-Service Studio** and **Agentic DataOps**

## Architecture Overview

![Agentic Terraform-as-a-Service & DataOps Architecture](docs/agent-architecture-map.jpg)

### Multi-Agent Architecture Breakdown

1. **Entry & Routing Layer (`backend/main.py`, `adk web`, `run.py`)**
   - **FastAPI Gateway (`backend/main.py`):** Exposes `/api/taas/*` for infrastructure provisioning and `/api/dataops/*` for ServiceNow ITSM analytics, managing stateful multi-turn Gemini sessions (`global` → `us-central1` fallback), workspace context scoping (`GCP` vs `AWS`), and serving the React Studio UI.
   - **Standalone Entrypoints:** Supports Google ADK Developer UI (`adk web`) and the interactive terminal runner (`run.py`).

2. **`TaaSAgent` (`taas_agent/agent.py`)**
   - **Model & Skill:** Built on Google ADK (`gemini-3.5-flash-lite` default) and loaded with **`SkillToolset: terraform-provisioning`** (`taas_agent/skills/terraform-provisioning/SKILL.md`), which enforces deterministic, template-driven workflows across isolated `artifacts/gcp/` (**8 GCP resources**) and `artifacts/aws/` (**6 AWS resources**) workspaces backed by versioned **GCS Remote State**.
   - **Tools Reference (`taas_agent/tools/tools.py`):**

     | Tool / Skill | Execution Context | Purpose & Key Parameters |
     | :--- | :--- | :--- |
     | **`SkillToolset (terraform-provisioning)`** | ADK Agent | Loads the declarative workflow skill (`SKILL.md`) governing GCP/AWS provisioning, customization, deactivation, and verification. |
     | **`generate_resource_files`** | Chat + ADK | Renders an approved template from `terraform_starters/<provider>/` into `artifacts/<provider>/<file>.tf`, ensures `main.tf`/`variables.tf`, validates inputs, and creates a tracked `request_id` (`resource_type`, `project_id`, `location`, `resource_name`, `config`). |
     | **`read_artifact_code`** | Chat + ADK | Reads generated `.tf` / `.tfvars` / `function.py` files from `artifacts/<provider>/` (falling back to starter templates when not yet created) for pre-plan inspection (`file_name`, `provider`). |
     | **`update_artifact_code`** | Chat + ADK | Applies custom HCL edits or `code_content`/`resource_block` updates in `artifacts/<provider>/`, resolves starter placeholders, deduplicates blocks, and runs `terraform fmt` (`file_name`, `code_content`, `resource_address`, `resource_block`, `provider`). |
     | **`lookup_terraform_docs`** | Chat + ADK | Fetches official HashiCorp Google/AWS Provider Markdown docs live from GitHub with zero disk caching and suggests HCL snippets for attributes such as tags/labels, retention, lifecycle rules, filters, or encryption (`resource_type`, `query`). |
     | **`plan_resource`** | Chat + ADK | Runs `terraform init -reconfigure`, `validate`, and targeted `terraform plan -target=<expected_address>`, inspects `terraform show -json` AST to block unauthorized changes, and saves a binary plan + `plan_sha256` in status `AWAITING_APPROVAL` (`request_id`). |
     | **`apply_resource`** 🔒 | **ADK Confirmation (`require_confirmation=True`) / UI Approval Gate** | Verifies `confirmation == "apply"` and checks the saved plan's SHA-256 digest before executing `terraform apply` against GCS remote state (`request_id`, `plan_sha256`, `confirmation`). Excluded from autonomous chat tools. |
     | **`plan_deactivate_resource`** | Chat + ADK | Non-destructively comments out (`# `) the targeted resource block inside `artifacts/<provider>/<file.tf` and generates a targeted destroy plan (`project_id`, `resource_name`, `resource_type`, `dataset_id`). |
     | **`plan_recreate_resource`** | Chat + ADK | Uncomments a previously deactivated HCL block in `artifacts/<provider>/<file.tf` and generates a targeted creation plan (`project_id`, `resource_name`, `resource_type`, `dataset_id`). |
     | **`verify_resource`** | Post-Apply / ADK | Polls live **GCP REST APIs** (`AuthorizedSession`) or **AWS `boto3`** (`ec2`, `s3`, `glue`, `sns`) with retry backoff—falling back safely to remote state on read-permission errors—to confirm `READY` or `DELETED` (`request_id`). |
     | **`get_request_status`** | Chat + ADK | Retrieves the current lifecycle state (`ARTIFACTS_READY`, `AWAITING_APPROVAL`, `READY`, `DELETED`, `BLOCKED_PLAN`, etc.) and `plan_summary` for a request (`request_id`). |
     | **`list_taas_resources`** | Chat + ADK | Lists active (`READY`/`APPLIED`) and optionally deactivated resources scoped by `provider` (`gcp`, `aws`, or `all`) and `project_id` (`project_id`, `include_deactivated`, `provider`). |

3. **`ServiceNowMasterAgent` (`dataops_agent/agent.py`)**
   - **Multi-Agent Supervisor Pattern:** Coordinates ServiceNow incident analytics over BigQuery (`servicenow_itsm.incidents`) by delegating across **5 specialist ADK sub-agents** (`dataops_agent/sub_agents/*/agent.py` + `SKILL.md` `SkillToolset`s). All tools in `dataops_agent/tools.py` build parameterized `bigquery.QueryJobConfig` queries supporting optional `time_scope` (`'ALL'` or `'MONTH'` with `month`/`year`), `assignment_group`, `priority`, and grouped breakdowns by `assignment_group`, `priority`, or `both`, while returning executable SQL on request.
   - **Sub-Agents & Tools Reference (`dataops_agent/tools.py`):**

     | Sub-Agent | Assigned Tools | Purpose & Metrics Computed |
     | :--- | :--- | :--- |
     | **`IncidentSummaryAgent`** | `count_all_incidents`, `count_all_incidents_breakdown`<br>`count_currently_open_incidents`, `count_open_incidents_by_group`<br>`get_currently_open_incident_details` | Returns total ticket volume and currently open backlog (`closed_date IS NULL`), with breakdowns by `assignment_group`, `priority`, or `both`, plus row-level details on demand. |
     | **`OpenedIncidentAgent`** | `count_opened_incidents`, `count_opened_incidents_breakdown`<br>`get_opened_incident_details` | Counts tickets created within a date range (`MONTH` or `ALL`), breaks down by `assignment_group`, `priority`, or `both`, and retrieves ticket row details (`limit=50`) when requested. |
     | **`ClosedIncidentAgent`** | `count_closed_incidents`, `count_closed_incidents_by_group`<br>`get_closed_incident_details` | Counts resolved tickets (`status = 'Closed'`), breaks down by `assignment_group`, `priority`, or `both`, and retrieves row-level closed ticket details on demand. |
     | **`MTTRAgent`** | `calculate_mttr`<br>`calculate_mttr_by_group` | Computes **Mean Time To Resolve (MTTR)** in hours and days (`TIMESTAMP_DIFF(closed_date, opened_date, SECOND)`) overall or grouped by `assignment_group`, `priority`, or `both`. |
     | **`AgingAgent`** | `calculate_open_incident_aging`<br>`calculate_open_incident_aging_by_group` | Measures active backlog age (`closed_date IS NULL`) in days overall or grouped by `assignment_group`, `priority`, or `both` to surface SLA risks. |

   - *(Note: `get_dataops_dashboard_kpis()` in `dataops_agent/tools.py` aggregates `count_all_incidents`, `count_open_incidents_by_group`, `calculate_mttr`, and `calculate_open_incident_aging` for the UI KPI header via `GET /api/dataops/kpis`.)*

4. **Developer Workspace & Application UI (`frontend/`)**
   - **Service Views:** Switch between **Terraform-as-a-Service Studio (`taas`)** (GCP/AWS toggle, 1-Click TaaS catalog, Pre-Plan Code Editor, SHA-256 Approval Gate, Active Resources) and **Agentic DataOps (`dataops`)**.
   - **Frontend Stack:** Built with **React JS**, **Vite**, and **Vanilla CSS** (`frontend/src/StudioApp.jsx` & `frontend/src/StudioLight.css`).

5. **Cloud Infrastructure & Orchestration**
   - **Backend:** **FastAPI** + **Uvicorn** (`backend/main.py`) on port `8000` serving APIs and the built React static bundle (`frontend/dist`).
   - **Infrastructure Provisioning:** **Terraform CLI (`>= 1.5.0`)** executing against isolated `artifacts/gcp/` and `artifacts/aws/` directories with remote state stored in a versioned **Google Cloud Storage** bucket.
   - **Cloud Verification & Analytics:** **GCP REST APIs** (`google.auth.transport.requests.AuthorizedSession`), **AWS `boto3`**, and **Google BigQuery** (`servicenow_itsm.incidents`).

## Motivation

Managing cloud infrastructure through conversational AI introduces serious risks if an LLM writes arbitrary HCL from scratch or runs unverified shell commands. This project demonstrates how to combine **LLM reasoning** with **deterministic DevOps guardrails**—template-driven generation, AST change-set isolation, SHA-256 binary plan verification, remote state locking, and non-destructive deactivation—so teams get self-service cloud speed without sacrificing governance.

## Libraries/frameworks used

<b>Built with</b>
- [Python](https://www.python.org/)
- [Terraform](https://www.terraform.io/)
- [Google Agent Development Kit (ADK)](https://google.github.io/adk-docs/)
- [Vertex AI Gemini (`google-genai`)](https://cloud.google.com/vertex-ai)
- [FastAPI](https://fastapi.tiangolo.com/)
- [Google Cloud Platform (BigQuery, GCS, Pub/Sub, GCE, Cloud Run Functions, Cloud SQL)](https://cloud.google.com/)
- [Amazon Web Services (`boto3`: EC2, S3, Glue, SNS)](https://aws.amazon.com/sdk-for-python/)
- [React JS](https://react.dev/)
- [Vite](https://vite.dev/)
- [Vanilla CSS](https://developer.mozilla.org/en-US/docs/Web/CSS)

## Cloning Repository

```bash
# clone this repo:
git clone https://github.com/adityasolanki205/Agentic-Terraform-as-a-Service.git
cd Agentic-Terraform-as-a-Service
```

## Initial Setup

1. **Google Cloud Account & Project:** Set up a GCP project (e.g., `solar-dialect-264808`) with billing enabled, or launch directly inside [Google Cloud Shell](https://shell.cloud.google.com/).
2. **AWS Account (For AWS Provisioning):** Create an IAM user in your AWS account with programmatic access keys (`AWS_ACCESS_KEY_ID` and `AWS_SECRET_ACCESS_KEY`) and permissions for the AWS services you plan to provision.
3. **IDE Setup (Optional):** Download [Google Antigravity](https://antigravity.google/) or open the workspace in Cloud Shell Editor if you want to modify starter templates or agent tools.

## Cloud infrastructure setup

1. **Enable Required Google Cloud APIs:**
   Enable the APIs used by TaaS and Agentic DataOps:
   - Vertex AI API (`aiplatform.googleapis.com`)
   - Cloud Storage API (`storage.googleapis.com`)
   - BigQuery API (`bigquery.googleapis.com`)
   - Cloud Pub/Sub API (`pubsub.googleapis.com`)
   - Compute Engine API (`compute.googleapis.com`)
   - Cloud Functions v2 / Cloud Run / Cloud Build APIs (`cloudfunctions.googleapis.com`, `run.googleapis.com`, `cloudbuild.googleapis.com`)
   - Cloud SQL Admin API (`sqladmin.googleapis.com`)

2. **Create a Versioned GCS Bucket for Remote Terraform State:**
   Create an existing bucket with **Object Versioning enabled** (required by TaaS before any `terraform plan` runs):
   - **Name:** `terraform-implementation` (configured via `TAAS_STATE_BUCKET`)
   - **Region:** `asia-south2` (or multi-region `US`)
   - **Versioning:** Enabled
   - **State Prefixes Used Automatically:**
     - GCP state: `gs://<TAAS_STATE_BUCKET>/taas/<project_id>/gcp/default.tfstate`
     - AWS state: `gs://<TAAS_STATE_BUCKET>/taas/<project_id>/aws/default.tfstate`

3. **Configure AWS IAM Permissions (for AWS Tab):**
   Attach IAM policies to your Terraform IAM user (`AWS_ACCESS_KEY_ID` / `AWS_SECRET_ACCESS_KEY`) covering:
   - **STS:** `sts:GetCallerIdentity`
   - **EC2:** `ec2:RunInstances`, `ec2:TerminateInstances`, `ec2:DescribeInstances`, `ec2:DescribeImages`, `ec2:CreateTags`
   - **S3:** `s3:CreateBucket`, `s3:DeleteBucket`, `s3:HeadBucket`, `s3:ListBucket`, bucket tagging/ACL read permissions
   - **Glue:** `glue:CreateDatabase`, `glue:DeleteDatabase`, `glue:GetDatabase`, `glue:CreateTable`, `glue:DeleteTable`, `glue:GetTable`
   - **SNS:** `sns:CreateTopic`, `sns:DeleteTopic`, `sns:GetTopicAttributes`, `sns:SetTopicAttributes`, `sns:TagResource`, `sns:ListTagsForResource`, `sns:ListTopics`, `sns:Subscribe`, `sns:Unsubscribe`, `sns:GetSubscriptionAttributes`, `sns:ListSubscriptions`, `sns:ListSubscriptionsByTopic`

4. **BigQuery Prerequisite for Agentic DataOps:**
   - **Agentic DataOps:** Expects ServiceNow incident data in BigQuery table `` `<BQ_PROJECT_ID>.servicenow_itsm.incidents` ``.

## Application setup

### 1. Run One-Click Setup (`setup.sh`)
In Google Cloud Shell or a Linux VM:

```bash
bash setup.sh
```

`setup.sh` performs the following automatically:
- Installs persistent **Terraform `v1.9.8`** to `$HOME/.local/bin/terraform` and updates `~/.bashrc`
- Creates and activates the Python virtual environment (`venv/`) and installs `requirements.txt`
- Generates `.env` with GCP, Vertex AI, Terraform state bucket, and AWS defaults

### 2. Configure Environment Variables (`.env`)
Verify or update `.env` in the repository root:

```dotenv
GOOGLE_GENAI_USE_VERTEXAI=TRUE
GOOGLE_CLOUD_PROJECT=<your-project>
GOOGLE_CLOUD_LOCATION=global
TAAS_DEFAULT_REGION=asia-south2
TAAS_STATE_BUCKET=<your-bucket>
TAAS_MODEL=gemini-3.5-flash-lite

# AWS Credentials & Default Region (for AWS workspace)
AWS_DEFAULT_REGION=ap-south-1
TAAS_AWS_DEFAULT_REGION=ap-south-1
AWS_ACCESS_KEY_ID=<your_aws_access_key_id>
AWS_SECRET_ACCESS_KEY=<your_aws_secret_access_key>
```

> [!NOTE]
> `backend/main.py` preserves `TAAS_DEFAULT_REGION` (default `asia-south2`) for GCP Terraform resources while routing Vertex AI Gemini calls through `global` (with `us-central1` fallback), since regional Gemini endpoints can return `501 UNIMPLEMENTED`.

### 3. Build & Start the Unified Studio (Backend + Frontend)

#### Option A: Production Single-Server Mode (FastAPI serving React `dist/`)
1. **Build the Frontend:**
   ```bash
   cd frontend
   npm install
   npm run build
   cd ..
   ```
2. **Start FastAPI (`backend/main.py`):**
   ```bash
   source venv/bin/activate
   uvicorn backend.main:app --host 0.0.0.0 --port 8000
   ```
   Open `http://localhost:8000` (or Web Preview on port `8000` in Cloud Shell). Interactive Swagger docs are available at `/api/docs`.

#### Option B: Local Development Mode (Hot Reload)
- **Terminal 1 (FastAPI Backend on port `8000`):**
  ```bash
  source venv/bin/activate
  uvicorn backend.main:app --host 0.0.0.0 --port 8000 --reload
  ```
- **Terminal 2 (Vite Frontend Dev Server on port `5173`):**
  ```bash
  cd frontend
  npm install
  npm run dev
  ```

#### Option C: Google ADK Web UI or Interactive CLI
- **Google ADK Developer UI:**
  ```bash
  source venv/bin/activate
  adk web --port 8080 --allow_origins "regex:https://.*\.cloudshell\.dev"
  ```
- **Terminal CLI (`run.py`):**
  ```bash
  source venv/bin/activate
  python run.py
  ```

### Troubleshooting: Port `8000` Already in Use (`[Errno 98]`)

If restarting `uvicorn` fails with `ERROR: [Errno 98] Address already in use`, stop any lingering backend/worker process holding port `8000` (such as an earlier `uvicorn` reloader or `adk web`) and restart:

```bash
# Check what owns port 8000
ss -ltnp 'sport = :8000' || ps aux | grep -E "uvicorn|backend\.main|adk|multiprocessing\.spawn"

# Kill existing backend/worker processes holding port 8000
pkill -9 -f "uvicorn" || true
pkill -9 -f "backend\.main" || true
pkill -9 -f "multiprocessing\.spawn" || true
pkill -9 -f "adk web" || true

# Start uvicorn again (or use --port 8001 if 8000 is held by another session)
uvicorn backend.main:app --host 0.0.0.0 --port 8000 --reload
```

## Application Process Descriptions

### 1. Supported Multi-Cloud Resources

All infrastructure is generated from reviewed templates in `terraform_starters/` and written into isolated per-provider workspaces (`artifacts/gcp/` or `artifacts/aws/`).

#### Google Cloud Platform (`artifacts/gcp/`)

| Resource Type Key | Terraform Resource | Artifact File | Notes & Defaults |
| :--- | :--- | :--- | :--- |
| `gcp.bigquery_dataset` | `google_bigquery_dataset` | `dataset.tf` | Dataset ID & region (default `asia-south2`) |
| `gcp.bigquery_table` | `google_bigquery_table` | `table.tf` | Parent `dataset_id`, `deletion_protection = false`, optional JSON `schema` |
| `gcp.storage_bucket` | `google_storage_bucket` | `bucket.tf` | Uniform bucket-level access enabled, versioning configurable |
| `gcp.pubsub_topic` | `google_pubsub_topic` | `topic.tf` | Topic name (location defaults to `global`) |
| `gcp.pubsub_subscription` | `google_pubsub_subscription` | `subscription.tf` | Parent `topic`, 7-day retention, 20s ack deadline |
| `gcp.compute_instance` | `google_compute_instance` | `compute.tf` | Debian 12 boot image, `e2-micro` default, zone `<location>-a` |
| `gcp.cloud_run_function` | `google_cloudfunctions2_function` | `function.tf` + `function.py` | 2nd Gen Python 3.12 HTTP function; auto-zips & uploads source to GCS |
| `gcp.cloud_sql_instance` | `google_sql_database_instance` | `sql.tf` | `POSTGRES_15` / `db-f1-micro` defaults, `deletion_protection = false` |

#### Amazon Web Services (`artifacts/aws/`)

| Resource Type Key | Terraform Resource | Artifact File | Notes & Defaults |
| :--- | :--- | :--- | :--- |
| `aws.ec2_instance` | `aws_instance` | `ec2.tf` | Amazon Linux 2023 AMI via `data.aws_ami`, `t3.micro` default |
| `aws.s3_bucket` | `aws_s3_bucket` | `s3.tf` | Globally unique lowercase bucket name, `force_destroy` configurable |
| `aws.glue_database` | `aws_glue_catalog_database` | `glue_database.tf` | Glue Data Catalog database in target AWS region (`ap-south-1` default) |
| `aws.glue_table` | `aws_glue_catalog_table` | `glue_table.tf` | Parent `database_name`, `EXTERNAL_TABLE`, optional JSON columns |
| `aws.sns_topic` | `aws_sns_topic` | `sns.tf` | Amazon SNS topic with `Name` and `ManagedBy = "taas"` tags |
| `aws.sns_subscription` | `aws_sns_topic_subscription` | `sns_subscription.tf` | Resolves topic name/ARN, auto-infers protocol (`email`, `sqs`, `https`, `lambda`, `sms`) |

### 2. Deterministic Provisioning & Approval Lifecycle

1. **Workspace Context & Template Rendering (`generate_resource_files`):**
   Chat requests automatically bind the active cloud workspace (`GCP` or `AWS`) so tools (`list_taas_resources`, `read_artifact_code`) remain strictly scoped. `generate_resource_files` copies provider `common/main.tf` and `common/variables.tf` if missing and upserts only the requested `# --- START: <addr> ---` / `# --- END: <addr> ---` HCL block into `artifacts/<provider>/<file>.tf`.
2. **Pre-Plan Code Customization & Live Docs (`update_artifact_code` / `lookup_terraform_docs`):**
   Developers can inspect starter or active `.tf` files in the right-hand **Pre-Plan Code** editor, customize attributes (tags/labels, lifecycle rules, storage classes, encryption), fetch live HashiCorp provider markdown docs directly from GitHub without local disk caching, and auto-format with `terraform fmt`.
3. **Remote State Init & AST Plan Validation (`plan_resource`):**
   - Verifies the GCS state bucket exists and has object versioning enabled.
   - Runs `terraform init -reconfigure -backend-config=backend.tfvars`, `terraform validate`, and `terraform plan -out=<request_dir>/terraform.tfplan`.
   - Inspects `terraform show -json` to enforce single-resource isolation:
     - **CREATE / RECREATE:** Confirms *only* the expected address has action `["create"]` and rejects `0`-change `no-op` plans or unexpected modifications/destroys.
     - **DEACTIVATE:** Confirms *only* the expected address has action `["delete"]`.
   - Computes and stores the binary plan's **SHA-256 digest** (`plan_sha256`).
4. **Human-in-the-Loop Approval Gate (`apply_resource`):**
   - Chat tools never run `terraform apply`; execution pauses in status `AWAITING_APPROVAL` until the user selects **`apply`** or **`dont apply`** in the Approval Gate UI (or confirms in ADK/CLI).
   - Before applying, `apply_resource` recomputes the SHA-256 hash of the saved per-request `terraform.tfplan` to ensure no changes occurred after review.
5. **Cloud Verification & State Sync (`verify_resource` & `sync_terraform_state`):**
   - Polls live **GCP REST APIs** (`AuthorizedSession`) or **AWS `boto3`** (`ec2`, `s3`, `glue`, `sns`), safely falling back to Terraform remote state inspection on read-permission `ClientError`.
   - Syncs `artifacts/<provider>/*.tf` and `.taas/requests/` against the authoritative GCS `.tfstate`.

### 3. Non-Destructive Deactivation & Recreation
- **Deactivate (`plan_deactivate_resource`):** Uses brace-depth parsing to comment out (`# `) only the targeted `resource "<type>" "<name>" { ... }` block inside `artifacts/<provider>/<file>.tf`, then generates a targeted destroy plan for approval.
- **Recreate (`plan_recreate_resource`):** Uncomments the preserved HCL block and plans creation cleanly without re-authoring configuration.

### 4. Repository Structure

```text
Agentic-Terraform-as-a-Service/
├── backend/
│   └── main.py                                  # FastAPI Gateway (/api/taas/*, /api/dataops/*)
├── taas_agent/                                  # Multi-Cloud Terraform-as-a-Service Agent (Google ADK)
│   ├── agent.py                                 # TaaSAgent definition + require_confirmation=True on apply_resource
│   ├── skills/
│   │   └── terraform-provisioning/SKILL.md      # Provisioning, customization, deactivation & verification workflow
│   └── tools/
│       └── tools.py                             # Deterministic Terraform lifecycle, AST validation & cloud verifiers
├── dataops_agent/                               # Agentic DataOps (ServiceNow ITSM Analytics)
│   ├── agent.py                                 # ServiceNowMasterAgent + 5 specialist sub-agents
│   └── tools.py                                 # Parameterized BigQuery SQL analytics tools
├── docs/
│   └── agent-architecture-map.jpg               # Multi-agent architecture diagram embedded in README.md
├── terraform_starters/                          # Approved HCL Templates (Single Source of Truth)
│   ├── gcp/                                     # common/, bigquery_dataset/, bigquery_table/, storage_bucket/,
│   │                                            # pubsub_topic/, pubsub_subscription/, compute_instance/,
│   │                                            # cloud_run_function/, cloud_sql_instance/
│   └── aws/                                     # common/, ec2_instance/, s3_bucket/, glue_database/,
│                                                # glue_table/, sns_topic/, sns_subscription/
├── artifacts/
│   ├── gcp/                                     # Runtime GCP Terraform workspace & generated .tf files
│   └── aws/                                     # Runtime AWS Terraform workspace & generated .tf files
├── frontend/                                    # React + Vite Multi-Cloud Studio UI
│   ├── package.json
│   └── src/
│       ├── StudioApp.jsx                        # Studio workspace (Chat, 1-Click TaaS, Code Editor, Approval Gate, Resources)
│       └── StudioLight.css                      # Light UI styling
├── Dockerfile                                   # Cloud Run backend image (Python 3.12 + Terraform 1.9.8 + cached providers)
├── .dockerignore                                # Excludes local frontend/venvs/state from Cloud Build context
├── run.py                                       # Standalone interactive CLI runner for TaaS
├── setup.sh                                     # Automated Cloud Shell setup (Terraform v1.9.8 + venv + .env)
└── requirements.txt                             # Python dependencies
```

## API Endpoints

The FastAPI backend (`backend/main.py`) exposes the following RESTful endpoints:

### 1. Terraform-as-a-Service Studio (`/api/taas/*`)
- **`POST /api/taas/chat`**: Stateful conversational endpoint for the TaaS Agent. Injects the active cloud workspace (`GCP` or `AWS`), binds safe chat tools (`TAAS_SAFE_CHAT_TOOLS`, excluding `apply_resource`), and returns the reply, synced artifact files, and any pending approval plan.
- **`GET /api/taas/artifacts`**: Loads all `.tf` / `.tfvars` / `function.py` files for the requested `provider` (`gcp` or `aws`), combining `artifacts/<provider>/` with fallback starter templates from `terraform_starters/`. Pass `sync=true` to sync from remote GCS state first.
- **`POST /api/taas/sync` | `GET /api/taas/sync`**: Synchronizes local `artifacts/<provider>/` files and `.taas/requests` records with `gs://<TAAS_STATE_BUCKET>/taas/<project_id>/<provider>/default.tfstate`.
- **`POST /api/taas/artifacts/update` | `PUT /api/taas/artifacts`**: Saves Pre-Plan Code Editor edits (resolving starter placeholders automatically), dedupes blocks, and formats HCL with `terraform fmt`.
- **`POST /api/taas/plan`**: Ensures/creates a request record for the selected right-panel file and runs `plan_resource`, returning the plan summary and `plan_sha256`.
- **`POST /api/taas/approve` | `POST /api/taas/apply`**: Executes `apply_resource` (or cancels on `dont apply`), runs asynchronous `verify_resource`, syncs GCS remote state, and returns detailed apply logs or errors.
- **`GET /api/taas/resources`**: Lists active and deactivated resources grouped by category for the specified `provider` (`gcp`, `aws`, or `all`).
- **`POST /api/taas/resources/deactivate` | `POST /api/taas/deactivate`**: Comments out the target resource block and generates a destroy plan (`AWAITING_APPROVAL`).
- **`POST /api/taas/resources/reactivate` | `POST /api/taas/recreate`**: Uncomments a preserved resource block and generates a creation plan (`AWAITING_APPROVAL`).
- **`POST /api/taas/docs`**: Live-fetches official Terraform Google/AWS provider markdown documentation and suggests copy-pasteable HCL snippets.

### 2. Agentic DataOps (`/api/dataops/*`)
- **`GET /api/dataops/kpis`**: Returns high-level ServiceNow incident KPIs from BigQuery.
- **`POST /api/dataops/chat`**: Conversational analytics endpoint backed by `ServiceNowMasterAgent` and parameterized BigQuery queries.

### 3. System & Health
- **`GET /api/health`**: Health check returning backend readiness and enabled platform services.
- **`GET /api/docs`**: Interactive FastAPI Swagger UI documentation.

## Cloud Deployment Guide (Cloud Run Backend + GCE HTTPS Frontend)

This POC setup separates the **FastAPI + ADK + Terraform backend** onto **Cloud Run** (serverless, scales `0 -> N`) and the **React + Caddy frontend** onto a **Compute Engine VM** (easy manual console/SSH lifecycle with automatic domainless HTTPS via `sslip.io`).

All runtime files persist in your GCS bucket (`TAAS_STATE_BUCKET`, e.g. `terraform-implementation`) under provider-scoped folders:
```text
gs://<TAAS_STATE_BUCKET>/taas/<project_id>/
├── gcp/default.tfstate
├── aws/default.tfstate
├── terraform_starters/              # Per-client starter templates (auto-seeded from repo, customizable in GCS)
│   ├── gcp/
│   └── aws/
├── artifacts/
│   ├── gcp/                         # *.tf, *.tfvars, function.py, and functions/<tf_name>-source.zip
│   └── aws/                         # *.tf, *.tfvars
└── requests/<request_id>/           # request.json + terraform.tfplan
```

### Part 1: Deploy Backend on Cloud Run (Setup Once)

1. **Enable APIs & Create Artifact Registry (GCP Console or Cloud Shell):**
   - Enable **Cloud Run**, **Artifact Registry**, **Cloud Build**, **Vertex AI**, **BigQuery**, and **Secret Manager** APIs.
   - Create `taas-repo` in **Artifact Registry → Create Repository** (`Format: Docker`, `Region: asia-south1`), or run:
     ```bash
     gcloud artifacts repositories create taas-repo \
       --project=solar-dialect-264808 \
       --repository-format=docker \
       --location=asia-south1
     ```
2. **Create Backend Service Account (GCP Console → IAM & Admin):**
   - Create `taas-backend-sa` with roles: `Vertex AI User`, `BigQuery Data Editor`, `BigQuery Job User`, `Storage Admin`, `Pub/Sub Editor`, `Compute Admin`, `Cloud Functions Admin`, `Cloud SQL Admin`, `Service Account User`, and `Secret Manager Secret Accessor` (if storing AWS keys in Secret Manager).
3. **Build & Push Backend Image (from Cloud Shell using repo `Dockerfile`):**
   Copy your project files (`backend/`, `taas_agent/`, `dataops_agent/`, `terraform_starters/`, `requirements.txt`, `Dockerfile`, `.dockerignore`) into Cloud Shell and run:
   ```bash
   gcloud builds submit --project=solar-dialect-264808 \
     --tag asia-south1-docker.pkg.dev/solar-dialect-264808/taas-repo/taas-backend:v1 .
   ```
4. **Deploy Cloud Run Service (GCP Console → Cloud Run → Deploy Container):**
   - **Container image:** `asia-south1-docker.pkg.dev/solar-dialect-264808/taas-repo/taas-backend:v1`
   - **Region:** `asia-south1`, **Authentication:** `Allow public access`
   - **Port:** `8000`, **Memory:** `2 GiB`, **CPU:** `2`, **Request timeout:** `600` seconds
   - **Scaling:** Min `0`, Max `2`, **Session affinity:** enabled
   - **Service Account:** `taas-backend-sa`
   - **Environment variables:**
     - `GOOGLE_CLOUD_PROJECT=solar-dialect-264808`
     - `GOOGLE_CLOUD_LOCATION=global`
     - `VERTEX_AI_LOCATION=global`
     - `GOOGLE_GENAI_USE_VERTEXAI=TRUE`
     - `TAAS_DEFAULT_REGION=asia-south2`
     - `TAAS_STATE_BUCKET=terraform-implementation`
     - `TAAS_MODEL=gemini-3.5-flash-lite`
     - `AWS_DEFAULT_REGION=ap-south-1`
     - `TAAS_AWS_DEFAULT_REGION=ap-south-1`
5. **Deploying Updates & Verifying Backend + GCS Starter Seeding:**
   - Whenever you update backend code, build a new tag and roll out traffic to `latest`:
     ```bash
     gcloud builds submit --project=solar-dialect-264808 \
       --tag asia-south1-docker.pkg.dev/solar-dialect-264808/taas-repo/taas-backend:v2 .

     gcloud run deploy taas-backend \
       --image=asia-south1-docker.pkg.dev/solar-dialect-264808/taas-repo/taas-backend:v2 \
       --region=asia-south1 \
       --project=solar-dialect-264808

     # If traffic was previously pinned to an older revision, shift 100% to latest:
     gcloud run services update-traffic taas-backend \
       --to-latest --region=asia-south1 --project=solar-dialect-264808
     ```
   - Verify `/api/health` and confirm `terraform_starters/` was seeded into GCS:
     ```bash
     RUN_URL=$(gcloud run services describe taas-backend --region=asia-south1 --project=solar-dialect-264808 --format="value(status.url)")
     curl -s "$RUN_URL/api/health"
     gcloud storage ls gs://terraform-implementation/taas/solar-dialect-264808/terraform_starters/
     ```

### Part 2: Setup Frontend VM with HTTPS (Repeatable Manual Console + SSH)

1. **Create VM (GCP Console → Compute Engine → VM instances):**
   - Region/Zone: `asia-south1-a`, Machine type: `e2-small`, OS: Debian 12 or Ubuntu 24.04 LTS.
   - Check both **Allow HTTP traffic** (`80`) and **Allow HTTPS traffic** (`443`).
2. **Copy `frontend/` to the VM (e.g., via `gcloud compute scp`) and run inside SSH:**
   ```bash
   # Install Caddy (auto-HTTPS + reverse proxy) and Node.js 20
   sudo apt-get update && sudo apt-get install -y curl caddy
   curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
   sudo apt-get install -y nodejs

   # Build React frontend from your copied frontend/ folder
   cd ~/frontend
   npm install && npm run build
   sudo mkdir -p /var/www/taas && sudo cp -r dist/* /var/www/taas/

   # Enable trusted HTTPS without buying a domain via sslip.io
   # IMPORTANT: Set Host explicitly without https:// or :443 so Cloud Run does not return Google 404
   PUBLIC_IP=$(curl -s ifconfig.me)
   HOST_DOMAIN="${PUBLIC_IP//./-}.sslip.io"
   CLOUD_RUN_HOST="YOUR-CLOUD-RUN-HOST.a.run.app"
   sudo tee /etc/caddy/Caddyfile > /dev/null <<EOF
   ${HOST_DOMAIN} {
       root * /var/www/taas

       handle /api/* {
           reverse_proxy https://${CLOUD_RUN_HOST} {
               header_up Host ${CLOUD_RUN_HOST}
           }
       }

       handle {
           try_files {path} /index.html
           file_server
       }
   }
   EOF

   sudo systemctl restart caddy
   curl -i "https://${HOST_DOMAIN}/api/health"
   echo "Live at: https://${HOST_DOMAIN}"
   ```
   *(If `sslip.io` ever hits public CA rate limits after frequent VM recreations, use `<IP>.nip.io` or `tls internal` in Caddy. Whenever you copy frontend changes onto the VM later, run `cd ~/frontend && npm run build && sudo cp -r dist/* /var/www/taas/`.)*

### Part 3: Restarting After Stopping the Frontend VM

- **Cloud Run Backend (`taas-backend`):** Requires no manual restart; Cloud Run scales down to zero when idle and wakes up automatically on the next request.
- **Frontend VM with a Static External IP:** Nothing to run; `caddy.service` starts automatically on boot and serves `/var/www/taas/` at the same `https://<IP-with-dashes>.sslip.io` URL. *(Note: GCP charges a small idle static IP fee while the VM is stopped.)*
- **Frontend VM with an Ephemeral External IP (default):** Stopping the VM releases its old public IP, and starting it assigns a new IP. SSH into the VM after starting it and update `/etc/caddy/Caddyfile` to match the new `sslip.io` hostname:
  ```bash
  PUBLIC_IP=$(curl -s ifconfig.me)
  HOST_DOMAIN="${PUBLIC_IP//./-}.sslip.io"
  CLOUD_RUN_HOST="YOUR-CLOUD-RUN-HOST.a.run.app"

  sudo tee /etc/caddy/Caddyfile > /dev/null <<EOF
  ${HOST_DOMAIN} {
      root * /var/www/taas

      handle /api/* {
          reverse_proxy https://${CLOUD_RUN_HOST} {
              header_up Host ${CLOUD_RUN_HOST}
          }
      }

      handle {
          try_files {path} /index.html
          file_server
      }
  }
  EOF

  sudo systemctl restart caddy
  curl -i "https://${HOST_DOMAIN}/api/health"
  echo "Frontend live at: https://${HOST_DOMAIN}"
  ```

📌 Final Notes

Agentic Terraform-as-a-Service follows enterprise DevSecOps and AI governance best practices:

- **Zero raw shell / hallucinated HCL execution** — all resources start from reviewed templates and pass `terraform show -json` AST inspection
- **Cryptographic Approval Gate** — binary plans are SHA-256 verified and applied only on explicit human approval
- **Isolated Multi-Cloud State** — separate GCP and AWS working directories and GCS remote-state prefixes prevent cross-cloud drift
- **Non-Destructive Lifecycle** — deactivated resources stay preserved in `.tf` files for fast, auditable recreation

## Credits
1. **Author:** [Aditya Solanki](https://github.com/adityasolanki205)
2. Related Platform Repository: [Agentic_DataOps](https://github.com/adityasolanki205/Agentic_DataOps)
