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

```mermaid
flowchart TD
    User(["👤 Cloud Developer / SRE"]) --> UI["🖥️ React + Vite Web Studio (frontend/)"]
    UI --> Gateway["⚡ Unified FastAPI Gateway (backend/main.py)"]

    subgraph Agents["🤖 Agentic Intelligence Layer (Vertex AI Gemini + Google ADK)"]
        direction TB
        TaaS["🏗️ TaaS Agent (taas_agent)\nMulti-Cloud Terraform Provisioning & Lifecycle"]
        DataOps["📊 Agentic DataOps (dataops_agent)\nServiceNow ITSM Supervisor (5 Sub-Agents)"]
    end

    Gateway --> TaaS
    Gateway --> DataOps

    subgraph TaaS_Runtime["🧱 Deterministic Terraform Engine (taas_agent/tools/tools.py)"]
        Starters["📁 terraform_starters/\nReviewed GCP & AWS HCL Templates"] --> Artifacts["📂 artifacts/gcp & artifacts/aws\nShared .tf Files & Pre-Plan Edits"]
        Artifacts --> TFPlan["🔒 AST Inspection + SHA-256 Plan Digest\nMandatory Human Approval Gate"]
        TFPlan --> State["🪣 Versioned GCS Remote State\ngs://TAAS_STATE_BUCKET/taas/project_id/provider"]
    end

    TaaS --> Starters
    State --> GCP["☁️ GCP Resources\nBigQuery • GCS • Pub/Sub • GCE • Cloud Run Fn • Cloud SQL"]
    State --> AWS["☁️ AWS Resources\nEC2 • S3 • Glue • SNS Topic • SNS Subscription"]
```

### Multi-Agent Architecture Breakdown

1. **Entry & Routing Layer (`backend/main.py`, `adk web`, `run.py`)**
   - **FastAPI Gateway (`backend/main.py`):** Exposes `/api/taas/*` for infrastructure provisioning and `/api/dataops/*` for ServiceNow ITSM analytics, managing stateful multi-turn Gemini sessions (`global` → `us-central1` fallback), workspace context scoping (`GCP` vs `AWS`), and serving the React Studio UI.
   - **Standalone Entrypoints:** Supports Google ADK Developer UI (`adk web`) and the interactive terminal runner (`run.py`).

2. **Root Agent 1 — `TaaSAgent` (`taas_agent/agent.py`)**
   - **Model & Skill:** Built on Google ADK (`gemini-3.5-flash-lite` default) and loaded with **`SkillToolset: terraform-provisioning`** (`taas_agent/skills/terraform-provisioning/SKILL.md`), which enforces deterministic, template-driven workflows.
   - **11 Terraform Lifecycle Tools (`taas_agent/tools/tools.py`):**
     - **Generation & Code Customization:** `generate_resource_files`, `read_artifact_code`, `update_artifact_code`, and live HashiCorp doc search via `lookup_terraform_docs`.
     - **Planning & Safety Guardrails:** `plan_resource` (targeted `-target` planning, AST JSON inspection, and SHA-256 digest generation), `plan_deactivate_resource` (non-destructive `#` commenting), and `plan_recreate_resource`.
     - **Approval Gate (`require_confirmation=True`):** `apply_resource` is wrapped in an ADK `FunctionTool(..., require_confirmation=True)` confirmation gate (and excluded from `TAAS_SAFE_CHAT_TOOLS` in chat mode) so infrastructure mutations only run after explicit human `apply` / `dont apply` confirmation.
     - **Verification & Inventory:** `verify_resource` (live GCP REST APIs & AWS `boto3` polling with remote-state fallback), `get_request_status`, and `list_taas_resources`.
   - **Target Infrastructure:** Isolated `artifacts/gcp/` (**8 GCP resources**) and `artifacts/aws/` (**6 AWS resources**) backed by versioned **GCS Remote State**.

3. **Root Agent 2 — `ServiceNowMasterAgent` (`dataops_agent/agent.py`)**
   - **Multi-Agent Supervisor Pattern:** Coordinates ServiceNow incident analytics over BigQuery (`servicenow_itsm.incidents`) by delegating across **5 specialist ADK sub-agents**, each wired to parameterized `QueryJobConfig` tools in `dataops_agent/tools.py` (preventing raw LLM SQL injection):
     - **`IncidentSummaryAgent`:** `count_all_incidents`, `count_open_incidents_by_group`
     - **`OpenedIncidentAgent`:** `count_opened_incidents`, `get_opened_incident_details`
     - **`ClosedIncidentAgent`:** `count_closed_incidents`, `count_closed_incidents_by_group`, `get_closed_incident_details`
     - **`MTTRAgent`:** `calculate_mttr`, `calculate_mttr_by_group`
     - **`AgingAgent`:** `calculate_open_incident_aging`, `calculate_open_incident_aging_by_group`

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
GOOGLE_CLOUD_PROJECT=solar-dialect-264808
GOOGLE_CLOUD_LOCATION=global
TAAS_DEFAULT_REGION=asia-south2
TAAS_STATE_BUCKET=terraform-implementation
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

📌 Final Notes

Agentic Terraform-as-a-Service follows enterprise DevSecOps and AI governance best practices:

- **Zero raw shell / hallucinated HCL execution** — all resources start from reviewed templates and pass `terraform show -json` AST inspection
- **Cryptographic Approval Gate** — binary plans are SHA-256 verified and applied only on explicit human approval
- **Isolated Multi-Cloud State** — separate GCP and AWS working directories and GCS remote-state prefixes prevent cross-cloud drift
- **Non-Destructive Lifecycle** — deactivated resources stay preserved in `.tf` files for fast, auditable recreation

## Credits
1. **Author:** [Aditya Solanki](https://github.com/adityasolanki205)
2. Related Platform Repository: [Agentic_DataOps](https://github.com/adityasolanki205/Agentic_DataOps)
