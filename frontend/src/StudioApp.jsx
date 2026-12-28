import { useState, useRef, useEffect } from 'react'
import axios from 'axios'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import {
  Send, User, Loader2, LogOut, Lock,
  Terminal, Database, Cloud, Code2, Play, CheckCircle2, XCircle, RefreshCw,
  Layers, AlertTriangle, Trash2, Save, Sparkles,
  Server, Activity, Search, FileCode, MessageSquare, Plus,
  ChevronDown, ChevronRight, PanelRightClose, PanelRightOpen, Check, ShieldCheck,
  HardDrive, Cpu, Zap, Copy, BarChart3, TrendingUp, PieChart, X,
  ChevronsLeft, ChevronsRight, Maximize2, Minimize2, Pencil, Eye
} from 'lucide-react'
import './StudioLight.css'


const DEFAULT_STARTER_FILES = {
  'bucket.tf': {
    content: `# Google Cloud Storage bucket resource template.
resource "google_storage_bucket" "taas_starter_bucket" {
  name                        = "taas-starter-bucket-\${var.project_id}"
  project                     = var.project_id
  location                    = var.location
  force_destroy               = false
  uniform_bucket_level_access = true

  versioning {
    enabled = false
  }
}`,
    starter_content: `# Google Cloud Storage bucket resource template.
resource "google_storage_bucket" "taas_starter_bucket" {
  name                        = "taas-starter-bucket-\${var.project_id}"
  project                     = var.project_id
  location                    = var.location
  force_destroy               = false
  uniform_bucket_level_access = true

  versioning {
    enabled = false
  }
}`,
    source: 'terraform_starters',
    source_path: 'terraform_starters/gcp/storage_bucket/bucket.tf',
    is_artifact: false
  },
  'dataset.tf': {
    content: `# BigQuery dataset resource template.
resource "google_bigquery_dataset" "taas_starter_dataset" {
  project    = var.project_id
  dataset_id = "taas_starter_dataset"
  location   = var.location
}`,
    starter_content: `# BigQuery dataset resource template.
resource "google_bigquery_dataset" "taas_starter_dataset" {
  project    = var.project_id
  dataset_id = "taas_starter_dataset"
  location   = var.location
}`,
    source: 'terraform_starters',
    source_path: 'terraform_starters/gcp/bigquery_dataset/dataset.tf',
    is_artifact: false
  },
  'table.tf': {
    content: `# BigQuery table resource template.
resource "google_bigquery_table" "taas_starter_table" {
  project             = var.project_id
  dataset_id          = "taas_starter_dataset"
  table_id            = "taas_starter_table"
  deletion_protection = false
}`,
    starter_content: `# BigQuery table resource template.
resource "google_bigquery_table" "taas_starter_table" {
  project             = var.project_id
  dataset_id          = "taas_starter_dataset"
  table_id            = "taas_starter_table"
  deletion_protection = false
}`,
    source: 'terraform_starters',
    source_path: 'terraform_starters/gcp/bigquery_table/table.tf',
    is_artifact: false
  },
  'topic.tf': {
    content: `# Google Cloud Pub/Sub topic resource template.
resource "google_pubsub_topic" "taas_starter_topic" {
  name    = "taas-starter-topic"
  project = var.project_id
}`,
    starter_content: `# Google Cloud Pub/Sub topic resource template.
resource "google_pubsub_topic" "taas_starter_topic" {
  name    = "taas-starter-topic"
  project = var.project_id
}`,
    source: 'terraform_starters',
    source_path: 'terraform_starters/gcp/pubsub_topic/topic.tf',
    is_artifact: false
  },
  'subscription.tf': {
    content: `# Google Cloud Pub/Sub subscription resource template.
resource "google_pubsub_subscription" "taas_starter_subscription" {
  name                       = "taas-starter-sub"
  topic                      = "projects/\${var.project_id}/topics/taas-starter-topic"
  project                    = var.project_id
  message_retention_duration = "604800s"
  retain_acked_messages      = false
  ack_deadline_seconds       = 20
}`,
    starter_content: `# Google Cloud Pub/Sub subscription resource template.
resource "google_pubsub_subscription" "taas_starter_subscription" {
  name                       = "taas-starter-sub"
  topic                      = "projects/\${var.project_id}/topics/taas-starter-topic"
  project                    = var.project_id
  message_retention_duration = "604800s"
  retain_acked_messages      = false
  ack_deadline_seconds       = 20
}`,
    source: 'terraform_starters',
    source_path: 'terraform_starters/gcp/pubsub_subscription/subscription.tf',
    is_artifact: false
  },
  'compute.tf': {
    content: `# Google Compute Engine VM instance resource template.
resource "google_compute_instance" "taas_starter_vm" {
  name                      = "taas-starter-vm"
  machine_type              = "e2-micro"
  zone                      = "\${var.location}-a"
  project                   = var.project_id
  allow_stopping_for_update = true

  boot_disk {
    initialize_params {
      image = "debian-cloud/debian-12"
    }
  }

  network_interface {
    network = "default"
    access_config {}
  }
}`,
    starter_content: `# Google Compute Engine VM instance resource template.
resource "google_compute_instance" "taas_starter_vm" {
  name                      = "taas-starter-vm"
  machine_type              = "e2-micro"
  zone                      = "\${var.location}-a"
  project                   = var.project_id
  allow_stopping_for_update = true

  boot_disk {
    initialize_params {
      image = "debian-cloud/debian-12"
    }
  }

  network_interface {
    network = "default"
    access_config {}
  }
}`,
    source: 'terraform_starters',
    source_path: 'terraform_starters/gcp/compute_instance/compute.tf',
    is_artifact: false
  },
  'function.tf': {
    content: `# Google Cloud Run Function (2nd Gen) resource template with Python Hello World source.
resource "google_cloudfunctions2_function" "taas_starter_function" {
  name        = "taas-starter-function"
  location    = var.location
  project     = var.project_id
  description = "Python Hello World Cloud Run Function managed by TaaS"

  build_config {
    runtime     = "python312"
    entry_point = "hello_http"
    source {
      storage_source {
        bucket = "terraform-implementation"
        object = "taas/\${var.project_id}/artifacts/gcp/functions/taas_starter_function-source.zip"
      }
    }
  }

  service_config {
    max_instance_count = 3
    available_memory   = "256M"
    timeout_seconds    = 60
  }
}`,
    starter_content: `# Google Cloud Run Function (2nd Gen) resource template with Python Hello World source.
resource "google_cloudfunctions2_function" "taas_starter_function" {
  name        = "taas-starter-function"
  location    = var.location
  project     = var.project_id
  description = "Python Hello World Cloud Run Function managed by TaaS"

  build_config {
    runtime     = "python312"
    entry_point = "hello_http"
    source {
      storage_source {
        bucket = "terraform-implementation"
        object = "taas/\${var.project_id}/artifacts/gcp/functions/taas_starter_function-source.zip"
      }
    }
  }

  service_config {
    max_instance_count = 3
    available_memory   = "256M"
    timeout_seconds    = 60
  }
}`,
    source: 'terraform_starters',
    source_path: 'terraform_starters/gcp/cloud_run_function/function.tf',
    is_artifact: false
  },
  'function.py': {
    content: `import functions_framework


@functions_framework.http
def hello_http(request):
    """HTTP Cloud Run Function returning a Python Hello World greeting."""
    request_json = request.get_json(silent=True)
    request_args = request.args

    if request_json and "name" in request_json:
        name = request_json["name"]
    elif request_args and "name" in request_args:
        name = request_args["name"]
    else:
        name = "World"

    return f"Hello, {name}! Welcome to TaaS Cloud Run Functions (Python)."`,
    starter_content: `import functions_framework


@functions_framework.http
def hello_http(request):
    """HTTP Cloud Run Function returning a Python Hello World greeting."""
    request_json = request.get_json(silent=True)
    request_args = request.args

    if request_json and "name" in request_json:
        name = request_json["name"]
    elif request_args and "name" in request_args:
        name = request_args["name"]
    else:
        name = "World"

    return f"Hello, {name}! Welcome to TaaS Cloud Run Functions (Python)."`,
    source: 'terraform_starters',
    source_path: 'terraform_starters/gcp/cloud_run_function/src/main.py',
    is_artifact: false
  },
  'sql.tf': {
    content: `# Google Cloud SQL database instance resource template.
resource "google_sql_database_instance" "taas_starter_sql" {
  name                = "taas-starter-sql"
  project             = var.project_id
  region              = var.location
  database_version    = "POSTGRES_15"
  deletion_protection = false

  settings {
    tier              = "db-f1-micro"
    availability_type = "ZONAL"
    disk_autoresize   = true
    disk_size         = 10
    disk_type         = "PD_SSD"
  }
}`,
    starter_content: `# Google Cloud SQL database instance resource template.
resource "google_sql_database_instance" "taas_starter_sql" {
  name                = "taas-starter-sql"
  project             = var.project_id
  region              = var.location
  database_version    = "POSTGRES_15"
  deletion_protection = false

  settings {
    tier              = "db-f1-micro"
    availability_type = "ZONAL"
    disk_autoresize   = true
    disk_size         = 10
    disk_type         = "PD_SSD"
  }
}`,
    source: 'terraform_starters',
    source_path: 'terraform_starters/gcp/cloud_sql_instance/sql.tf',
    is_artifact: false
  },
  'main.tf': {
    content: `terraform {
  required_version = ">= 1.5.0"
  required_providers {
    google = {
      source  = "hashicorp/google"
      version = ">= 5.0, < 8.0"
    }
  }
  backend "gcs" {}
}

provider "google" {
  project = var.project_id
}`,
    starter_content: `terraform {
  required_version = ">= 1.5.0"
  required_providers {
    google = {
      source  = "hashicorp/google"
      version = ">= 5.0, < 8.0"
    }
  }
  backend "gcs" {}
}

provider "google" {
  project = var.project_id
}`,
    source: 'terraform_starters',
    source_path: 'terraform_starters/gcp/common/main.tf',
    is_artifact: false
  },
  'variables.tf': {
    content: `variable "project_id" {
  description = "Google Cloud project ID."
  type        = string
}

variable "location" {
  description = "Google Cloud default location."
  type        = string
  default     = "asia-south2"
}`,
    starter_content: `variable "project_id" {
  description = "Google Cloud project ID."
  type        = string
}

variable "location" {
  description = "Google Cloud default location."
  type        = string
  default     = "asia-south2"
}`,
    source: 'terraform_starters',
    source_path: 'terraform_starters/gcp/common/variables.tf',
    is_artifact: false
  }
}

const ARTIFACT_FILE_LIST = [
  { name: 'bucket.tf', label: 'bucket.tf', desc: 'GCS Buckets' },
  { name: 'dataset.tf', label: 'dataset.tf', desc: 'BigQuery Datasets' },
  { name: 'table.tf', label: 'table.tf', desc: 'BigQuery Tables' },
  { name: 'topic.tf', label: 'topic.tf', desc: 'Pub/Sub Topics' },
  { name: 'subscription.tf', label: 'subscription.tf', desc: 'Pub/Sub Subscriptions' },
  { name: 'compute.tf', label: 'compute.tf', desc: 'Compute Engine VMs' },
  { name: 'function.tf', label: 'function.tf', desc: 'Cloud Run Functions' },
  { name: 'function.py', label: 'function.py', desc: 'Python Hello World Code' },
  { name: 'sql.tf', label: 'sql.tf', desc: 'Cloud SQL Instances' },
  { name: 'main.tf', label: 'main.tf', desc: 'Provider & GCS Backend' },
  { name: 'variables.tf', label: 'variables.tf', desc: 'Input Variables' }
]

const CATEGORY_METADATA = {
  storage_bucket: { label: 'Cloud Storage Buckets', file: 'bucket.tf', icon: Cloud, provider: 'gcp' },
  bigquery_dataset: { label: 'BigQuery Datasets', file: 'dataset.tf', icon: Database, provider: 'gcp' },
  bigquery_table: { label: 'BigQuery Tables', file: 'table.tf', icon: Database, provider: 'gcp' },
  compute_instance: { label: 'Compute Engine VMs', file: 'compute.tf', icon: Cpu, provider: 'gcp' },
  cloud_run_function: { label: 'Cloud Run Functions', file: 'function.tf', icon: Zap, provider: 'gcp' },
  cloud_sql_instance: { label: 'Cloud SQL Instances', file: 'sql.tf', icon: Database, provider: 'gcp' },
  pubsub_topic: { label: 'Pub/Sub Topics', file: 'topic.tf', icon: Server, provider: 'gcp' },
  pubsub_subscription: { label: 'Pub/Sub Subscriptions', file: 'subscription.tf', icon: Server, provider: 'gcp' },
  ec2_instance: { label: 'EC2 Instances', file: 'ec2.tf', icon: Cpu, provider: 'aws' },
  s3_bucket: { label: 'S3 Buckets', file: 's3.tf', icon: HardDrive, provider: 'aws' },
  glue_database: { label: 'Glue Databases', file: 'glue_database.tf', icon: Database, provider: 'aws' },
  glue_table: { label: 'Glue Tables', file: 'glue_table.tf', icon: Database, provider: 'aws' },
  sns_topic: { label: 'SNS Topics', file: 'sns.tf', icon: Server, provider: 'aws' },
  sns_subscription: { label: 'SNS Subscriptions', file: 'sns_subscription.tf', icon: Server, provider: 'aws' }
}

const AWS_DEFAULT_STARTER_FILES = {
  'ec2.tf': {
    content: `# AWS EC2 instance resource template (Amazon Linux 2023).
resource "aws_instance" "taas_starter_ec2" {
  ami                         = data.aws_ami.al2023.id
  instance_type               = "t3.micro"
  associate_public_ip_address = false

  tags = {
    Name      = "taas-starter-ec2"
    ManagedBy = "taas"
  }
}`,
    starter_content: `# AWS EC2 instance resource template (Amazon Linux 2023).
resource "aws_instance" "taas_starter_ec2" {
  ami                         = data.aws_ami.al2023.id
  instance_type               = "t3.micro"
  associate_public_ip_address = false

  tags = {
    Name      = "taas-starter-ec2"
    ManagedBy = "taas"
  }
}`,
    source: 'terraform_starters',
    source_path: 'terraform_starters/aws/ec2_instance/ec2.tf',
    is_artifact: false
  },
  'main.tf': {
    content: `terraform {
  required_version = ">= 1.5.0"

  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 5.0"
    }
  }

  backend "gcs" {}
}

provider "aws" {
  region = var.aws_region
}

data "aws_ami" "al2023" {
  most_recent = true
  owners      = ["amazon"]

  filter {
    name   = "name"
    values = ["al2023-ami-2023*-x86_64"]
  }

  filter {
    name   = "virtualization-type"
    values = ["hvm"]
  }
}`,
    starter_content: `terraform {
  required_version = ">= 1.5.0"
  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 5.0"
    }
  }
  backend "gcs" {}
}

provider "aws" {
  region = var.aws_region
}`,
    source: 'terraform_starters',
    source_path: 'terraform_starters/aws/common/main.tf',
    is_artifact: false
  },
  'variables.tf': {
    content: `variable "aws_region" {
  description = "AWS region explicitly provided for this request (default: ap-south-1)."
  type        = string
  default     = "ap-south-1"
}`,
    starter_content: `variable "aws_region" {
  description = "AWS region explicitly provided for this request (default: ap-south-1)."
  type        = string
  default     = "ap-south-1"
}`,
    source: 'terraform_starters',
    source_path: 'terraform_starters/aws/common/variables.tf',
    is_artifact: false
  },
  's3.tf': {
    content: `# Amazon S3 bucket resource template.
resource "aws_s3_bucket" "taas_starter_s3" {
  bucket        = "taas-starter-s3-solar-dialect-264808"
  force_destroy = false

  tags = {
    Name      = "taas-starter-s3-solar-dialect-264808"
    ManagedBy = "taas"
  }
}`,
    starter_content: `# Amazon S3 bucket resource template.
resource "aws_s3_bucket" "taas_starter_s3" {
  bucket        = "taas-starter-s3-solar-dialect-264808"
  force_destroy = false

  tags = {
    Name      = "taas-starter-s3-solar-dialect-264808"
    ManagedBy = "taas"
  }
}`,
    source: 'terraform_starters',
    source_path: 'terraform_starters/aws/s3_bucket/s3.tf',
    is_artifact: false
  },
  'glue_database.tf': {
    content: `# AWS Glue Data Catalog Database resource template.
resource "aws_glue_catalog_database" "taas_starter_glue_db" {
  name        = "taas_starter_glue_db"
  description = "AWS Glue Catalog database managed by TaaS"
}`,
    starter_content: `# AWS Glue Data Catalog Database resource template.
resource "aws_glue_catalog_database" "taas_starter_glue_db" {
  name        = "taas_starter_glue_db"
  description = "AWS Glue Catalog database managed by TaaS"
}`,
    source: 'terraform_starters',
    source_path: 'terraform_starters/aws/glue_database/glue_database.tf',
    is_artifact: false
  },
  'glue_table.tf': {
    content: `# AWS Glue Data Catalog Table resource template.
resource "aws_glue_catalog_table" "taas_starter_glue_table" {
  name          = "taas_starter_glue_table"
  database_name = "taas_starter_glue_db"
  table_type    = "EXTERNAL_TABLE"
}`,
    starter_content: `# AWS Glue Data Catalog Table resource template.
resource "aws_glue_catalog_table" "taas_starter_glue_table" {
  name          = "taas_starter_glue_table"
  database_name = "taas_starter_glue_db"
  table_type    = "EXTERNAL_TABLE"
}`,
    source: 'terraform_starters',
    source_path: 'terraform_starters/aws/glue_table/glue_table.tf',
    is_artifact: false
  },
  'sns.tf': {
    content: `# Amazon SNS Topic resource template.
resource "aws_sns_topic" "taas_starter_sns" {
  name = "taas-starter-sns-topic"

  tags = {
    Name      = "taas-starter-sns-topic"
    ManagedBy = "taas"
  }
}`,
    starter_content: `# Amazon SNS Topic resource template.
resource "aws_sns_topic" "taas_starter_sns" {
  name = "taas-starter-sns-topic"

  tags = {
    Name      = "taas-starter-sns-topic"
    ManagedBy = "taas"
  }
}`,
    source: 'terraform_starters',
    source_path: 'terraform_starters/aws/sns_topic/sns.tf',
    is_artifact: false
  },
  'sns_subscription.tf': {
    content: `# Amazon SNS Subscription resource template.
resource "aws_sns_topic_subscription" "taas_starter_sns_sub" {
  topic_arn = "arn:aws:sns:ap-south-1:747332453122:taas-starter-sns-topic"
  protocol  = "email"
  endpoint  = "user@example.com"
}`,
    starter_content: `# Amazon SNS Subscription resource template.
resource "aws_sns_topic_subscription" "taas_starter_sns_sub" {
  topic_arn = "arn:aws:sns:ap-south-1:747332453122:taas-starter-sns-topic"
  protocol  = "email"
  endpoint  = "user@example.com"
}`,
    source: 'terraform_starters',
    source_path: 'terraform_starters/aws/sns_subscription/sns_subscription.tf',
    is_artifact: false
  }
}

const AWS_ARTIFACT_FILE_LIST = [
  { name: 'ec2.tf', label: 'ec2.tf', desc: 'AWS EC2 Instances' },
  { name: 's3.tf', label: 's3.tf', desc: 'Amazon S3 Buckets' },
  { name: 'glue_database.tf', label: 'glue_database.tf', desc: 'Glue Catalog Databases' },
  { name: 'glue_table.tf', label: 'glue_table.tf', desc: 'Glue Catalog Tables' },
  { name: 'sns.tf', label: 'sns.tf', desc: 'Amazon SNS Topics' },
  { name: 'sns_subscription.tf', label: 'sns_subscription.tf', desc: 'Amazon SNS Subscriptions' },
  { name: 'main.tf', label: 'main.tf', desc: 'AWS Provider & GCS Backend' },
  { name: 'variables.tf', label: 'variables.tf', desc: 'AWS Input Variables' }
]

const AWS_UMBRELLA_CATALOG = [
  {
    id: 'data',
    label: 'Data',
    icon: Database,
    items: [
      {
        id: 'glue_database',
        label: 'Glue Database',
        defaultFile: 'glue_database.tf',
        userTrigger: 'Create an AWS Glue Database',
        assistantAsk:
          'What would you like the **AWS Glue Database** to be named (lowercase letters, digits, or underscores), and in which **AWS region** (default `ap-south-1`)?',
        buildAgentPrompt: (reply) =>
          `Create an AWS Glue Catalog database (aws.glue_database) using GCS remote state project solar-dialect-264808 with these details: ${reply} (default AWS region ap-south-1 if not specified). Use generate_resource_files once for glue_database.tf and run plan_resource. In your response, state that the plan is ready and show the code block only once.`
      },
      {
        id: 'glue_table',
        label: 'Glue Table',
        defaultFile: 'glue_table.tf',
        userTrigger: 'Create an AWS Glue Table',
        assistantAsk:
          'What would you like the **AWS Glue Table** to be named, which parent **Glue Database** should it live in, optional **columns JSON** (e.g. `[{"name":"id","type":"string"}]`), and which **AWS region** (default `ap-south-1`)?',
        buildAgentPrompt: (reply) =>
          `Create an AWS Glue Catalog table (aws.glue_table) using GCS remote state project solar-dialect-264808. The user was asked in order for (1) AWS Glue Table name (resource_name), (2) parent Glue Database name (config.database_name), (3) optional columns JSON, and (4) AWS region, and replied: "${reply}" (default AWS region ap-south-1 if not specified; map positional values in that exact order unless explicitly labeled). Pass database_name (and optional columns) in config. Use generate_resource_files once for glue_table.tf and run plan_resource. In your response, state that the plan is ready and show the code block only once.`
      }
    ]
  },
  {
    id: 'storage',
    label: 'Storage',
    icon: HardDrive,
    items: [
      {
        id: 's3_bucket',
        label: 'S3 Bucket',
        defaultFile: 's3.tf',
        userTrigger: 'Create an Amazon S3 Bucket',
        assistantAsk:
          'What globally unique lowercase name would you like for the **Amazon S3 Bucket**, and in which **AWS region** (default `ap-south-1`)?',
        buildAgentPrompt: (reply) =>
          `Create an Amazon S3 bucket (aws.s3_bucket) using GCS remote state project solar-dialect-264808 with these details: ${reply} (default AWS region ap-south-1 if not specified). Use generate_resource_files once for s3.tf and run plan_resource. In your response, state that the plan is ready and show the code block only once.`
      }
    ]
  },
  {
    id: 'compute',
    label: 'Compute',
    icon: Cpu,
    items: [
      {
        id: 'ec2_instance',
        label: 'EC2 Instance',
        defaultFile: 'ec2.tf',
        userTrigger: 'Create an AWS EC2 Instance',
        assistantAsk:
          'What would you like the **EC2 Instance** to be named (`Name` tag), which **AWS region** (default `ap-south-1`), and which **instance type** (default `t3.micro`)?',
        buildAgentPrompt: (reply) =>
          `Create an AWS EC2 instance (aws.ec2_instance) using GCS remote state project solar-dialect-264808 with these details: ${reply} (default AWS region ap-south-1 and instance_type t3.micro if not specified). Use generate_resource_files once for ec2.tf and run plan_resource. In your response, state that the plan is ready and show the code block only once.`
      }
    ]
  },
  {
    id: 'messaging',
    label: 'Messaging',
    icon: Server,
    items: [
      {
        id: 'sns_topic',
        label: 'SNS Topic',
        defaultFile: 'sns.tf',
        userTrigger: 'Create an Amazon SNS Topic',
        assistantAsk:
          'What would you like the **Amazon SNS Topic** to be named, and in which **AWS region** (default `ap-south-1`)?',
        buildAgentPrompt: (reply) =>
          `Create an Amazon SNS topic (aws.sns_topic) using GCS remote state project solar-dialect-264808 with these details: ${reply} (default AWS region ap-south-1 if not specified). Use generate_resource_files once for sns.tf and run plan_resource. In your response, state that the plan is ready and show the code block only once.`
      },
      {
        id: 'sns_subscription',
        label: 'SNS Subscription',
        defaultFile: 'sns_subscription.tf',
        userTrigger: 'Create an Amazon SNS Subscription',
        assistantAsk:
          'What **SNS Topic** (topic name or ARN) should this subscribe to, what **protocol** (`email`, `sqs`, `https`, `lambda`), what **endpoint** (e.g. email address, queue ARN, or URL), and which **AWS region** (default `ap-south-1`)?',
        buildAgentPrompt: (reply) =>
          `Create an Amazon SNS subscription (aws.sns_subscription) using GCS remote state project solar-dialect-264808. The user was asked in order for (1) SNS Topic name or ARN, (2) protocol, (3) endpoint, and (4) AWS region, and replied: "${reply}" (default AWS region ap-south-1 if not specified; map positional values in that exact order unless explicitly labeled). Pass topic (or topic_arn), protocol, and endpoint in config. Use generate_resource_files once for sns_subscription.tf and run plan_resource. In your response, state that the plan is ready and show the code block only once.`
      }
    ]
  }
]



// 1-Click TaaS Umbrella Resource Catalog (Only Available Resources in terraform_starters/gcp)
const TAAS_UMBRELLA_CATALOG = [
  {
    id: 'data',
    label: 'Data',
    icon: Database,
    items: [
      {
        id: 'bigquery_dataset',
        label: 'BigQuery Dataset',
        defaultFile: 'dataset.tf',
        userTrigger: 'Create a BigQuery Dataset',
        assistantAsk:
          'What would you like the **BigQuery Dataset** to be named, and which **region** do you want to create it in (e.g., `asia-south2`)?',
        buildAgentPrompt: (reply) =>
          `Create a BigQuery dataset in project solar-dialect-264808 with these details: ${reply} (default region asia-south2 if not specified). Use generate_resource_files once for dataset.tf and run plan_resource. In your response, state that the plan is ready and show the code block only once.`
      },
      {
        id: 'bigquery_table',
        label: 'BigQuery Table',
        defaultFile: 'table.tf',
        userTrigger: 'Create a BigQuery Table',
        assistantAsk:
          'What would you like the **BigQuery Table** to be named, which **Dataset ID** should it be created in, and which **region** do you want to use (e.g., `asia-south2`)?',
        buildAgentPrompt: (reply) =>
          `Create a BigQuery table (gcp.bigquery_table) in project solar-dialect-264808. The user was asked in order for (1) Table ID (resource_name), (2) parent Dataset ID (config.dataset_id), and (3) region, and replied: "${reply}" (default region asia-south2 if not specified; map positional values in that exact order without swapping or stripping hyphens from table_id unless explicitly labeled). Use generate_resource_files once for table.tf and run plan_resource. In your response, state that the plan is ready and show the code block only once.`
      }
    ]
  },
  {
    id: 'storage',
    label: 'Storage',
    icon: HardDrive,
    items: [
      {
        id: 'storage_bucket',
        label: 'Cloud Storage Bucket',
        defaultFile: 'bucket.tf',
        userTrigger: 'Create a Cloud Storage Bucket',
        assistantAsk:
          'What would you like the **Cloud Storage Bucket** to be named, and which **region** do you want to create it in (e.g., `asia-south2`)?',
        buildAgentPrompt: (reply) =>
          `Create a GCS storage bucket in project solar-dialect-264808 with these details: ${reply} (default region asia-south2 if not specified). Use generate_resource_files once for bucket.tf and run plan_resource. In your response, state that the plan is ready and show the code block only once.`
      }
    ]
  },
  {
    id: 'compute',
    label: 'Compute',
    icon: Cpu,
    items: [
      {
        id: 'compute_instance',
        label: 'Compute Engine',
        defaultFile: 'compute.tf',
        userTrigger: 'Create a Compute Engine VM Instance',
        assistantAsk:
          'What would you like the **Compute Engine VM** to be named, which **region/zone** (e.g., `asia-south2` or `asia-south2-a`), and which **machine type** (default `e2-micro`)?',
        buildAgentPrompt: (reply) =>
          `Create a Compute Engine VM instance in project solar-dialect-264808 with these details: ${reply} (default region asia-south2 / zone asia-south2-a and machine_type e2-micro if not specified). Use generate_resource_files once for compute.tf and run plan_resource. In your response, state that the plan is ready and show the code block only once.`
      },
      {
        id: 'cloud_run_function',
        label: 'Cloud Run Function',
        defaultFile: 'function.tf',
        userTrigger: 'Create a Cloud Run Function (Python)',
        assistantAsk:
          'What would you like the **Cloud Run Function** to be named, and which **region** do you want to deploy the Python Hello World code in (e.g., `asia-south2`)?',
        buildAgentPrompt: (reply) =>
          `Create a Cloud Run Function (2nd Gen Python Hello World) in project solar-dialect-264808 with these details: ${reply} (default region asia-south2 if not specified). Use generate_resource_files once for function.tf and run plan_resource. In your response, state that the plan is ready and show the code block only once.`
      }
    ]
  },
  {
    id: 'databases',
    label: 'Databases',
    icon: Layers,
    items: [
      {
        id: 'cloud_sql_instance',
        label: 'Cloud SQL',
        defaultFile: 'sql.tf',
        userTrigger: 'Create a Cloud SQL Instance',
        assistantAsk:
          'What would you like the **Cloud SQL instance** to be named, which **region** (e.g., `asia-south2`), and which **database engine** (`POSTGRES_15` default or `MYSQL_8_0`)?',
        buildAgentPrompt: (reply) =>
          `Create a Cloud SQL instance in project solar-dialect-264808 with these details: ${reply} (default region asia-south2, database_version POSTGRES_15, tier db-f1-micro if not specified). Use generate_resource_files once for sql.tf and run plan_resource. In your response, state that the plan is ready and show the code block only once.`
      }
    ]
  },
  {
    id: 'messaging',
    label: 'Messaging',
    icon: Server,
    items: [
      {
        id: 'pubsub_topic',
        label: 'Pub/Sub Topic',
        defaultFile: 'topic.tf',
        userTrigger: 'Create a Pub/Sub Topic',
        assistantAsk:
          'What would you like the **Pub/Sub Topic** to be named, and which **region** do you want to create it in (e.g., `asia-south2`)?',
        buildAgentPrompt: (reply) =>
          `Create a Pub/Sub topic in project solar-dialect-264808 with these details: ${reply}. Use generate_resource_files once for topic.tf and run plan_resource. In your response, state that the plan is ready and show the code block only once.`
      },
      {
        id: 'pubsub_subscription',
        label: 'Pub/Sub Subscription',
        defaultFile: 'subscription.tf',
        userTrigger: 'Create a Pub/Sub Subscription',
        assistantAsk:
          'What would you like the **Pub/Sub Subscription** to be named, which **Pub/Sub Topic** should it attach to, and in which **region**?',
        buildAgentPrompt: (reply) =>
          `Create a Pub/Sub subscription (gcp.pubsub_subscription) in project solar-dialect-264808. The user was asked in order for (1) Subscription name (resource_name), (2) parent Pub/Sub Topic name (config.topic), and (3) region, and replied: "${reply}" (map positional values in that exact order unless explicitly labeled). Use generate_resource_files once for subscription.tf and run plan_resource. In your response, state that the plan is ready and show the code block only once.`
      }
    ]
  }
]

const API_BASE = import.meta.env.VITE_API_BASE_URL || ''

function ThinkingSpheres() {
  return (
    <div className="floating-spheres" aria-label="Thinking">
      <span className="sphere" />
      <span className="sphere" />
      <span className="sphere" />
    </div>
  )
}

function CodeBlockWithCopy({ language, code }) {
  const [copied, setCopied] = useState(false)

  const handleCopy = async () => {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(code)
      } else {
        const ta = document.createElement('textarea')
        ta.value = code
        ta.setAttribute('readonly', '')
        ta.style.position = 'fixed'
        ta.style.left = '-9999px'
        document.body.appendChild(ta)
        ta.select()
        document.execCommand('copy')
        document.body.removeChild(ta)
      }
      setCopied(true)
      setTimeout(() => setCopied(false), 1800)
    } catch {
      setCopied(false)
    }
  }

  return (
    <div className="chat-code-card">
      <div className="chat-code-header">
        <span className="chat-code-lang">{(language || 'code').toUpperCase()}</span>
        <button
          type="button"
          className={`chat-copy-btn ${copied ? 'copied' : ''}`}
          onClick={handleCopy}
          title={copied ? 'Copied' : 'Copy to clipboard'}
        >
          {copied ? <Check size={13} /> : <Copy size={13} />}
          <span>{copied ? 'Copied' : 'Copy'}</span>
        </button>
      </div>
      <pre>
        <code>{code}</code>
      </pre>
    </div>
  )
}

const CHAT_MARKDOWN_COMPONENTS = {
  pre({ children }) {
    const child = Array.isArray(children) ? children[0] : children
    if (child && child.props) {
      const className = child.props.className || ''
      const match = /language-([\w-]+)/.exec(className)
      const lang = match ? match[1] : 'sql'
      const rawChildren = child.props.children
      const rawText = Array.isArray(rawChildren)
        ? rawChildren.join('')
        : String(rawChildren || '')
      const raw = rawText.replace(/\n$/, '')
      return <CodeBlockWithCopy language={lang} code={raw} />
    }
    return <pre>{children}</pre>
  },
}

function ChatMarkdown({ content }) {
  return (
    <ReactMarkdown remarkPlugins={[remarkGfm]} components={CHAT_MARKDOWN_COMPONENTS}>
      {content}
    </ReactMarkdown>
  )
}

const CHART_PALETTE = [
  '#7da7d9',
  '#9ec5b8',
  '#b5a8d5',
  '#e4be8d',
  '#df9ca4',
  '#8cc4cf',
  '#9aa9df',
  '#d6a4c2',
  '#4e79c7',
  '#3d9986',
  '#7c6bc4',
  '#cf8d43',
  '#c96472',
  '#3b9ab2',
  '#5b72c9',
  '#ae6699',
]

function formatChartValue(val) {
  if (typeof val !== 'number' || Number.isNaN(val)) return '0'
  return Number.isInteger(val) ? val.toLocaleString() : val.toFixed(2)
}

function canShowChartOptions(text) {
  if (!text) return false
  const trimmed = text.trim()
  if (trimmed.startsWith('Error') || trimmed.startsWith('⚠️')) return false
  if (trimmed.endsWith('?') && trimmed.length < 180) return false
  return /\d/.test(trimmed)
}

function DataOpsChartCard({ chart }) {
  const [hovered, setHovered] = useState(null)
  if (!chart || !Array.isArray(chart.data)) return null

  const { chart_type: chartType = 'bar', title = 'Chart', unit = '', series = [], data = [] } = chart
  const activeSeries = series.length ? series : [{ key: 'value', label: title, color: CHART_PALETTE[0] }]

  if (!data.length) {
    return (
      <div className="dataops-chart-card">
        <div className="dataops-chart-header">
          <span className="dataops-chart-title">{title}</span>
          <span className="dataops-chart-badge">{chartType.replace('_', ' ').toUpperCase()}</span>
        </div>
        <p className="dataops-chart-empty">No matching data points found for this chart.</p>
      </div>
    )
  }

  const width = 680
  const height = 280
  const padLeft = 56
  const padRight = 20
  const padTop = 24
  const padBottom = 42
  const plotW = width - padLeft - padRight
  const plotH = height - padTop - padBottom

  const renderFloatingTooltip = () => {
    if (!hovered || hovered.xPct === undefined || hovered.yPct === undefined) return null
    return (
      <div
        className="dataops-chart-tooltip"
        style={{
          left: `${Math.min(84, Math.max(16, hovered.xPct))}%`,
          top: `${Math.max(8, hovered.yPct)}%`,
        }}
      >
        <div className="tooltip-title">{hovered.label}</div>
        <div className="tooltip-value">
          {hovered.series ? `${hovered.series}: ` : ''}
          <strong>{formatChartValue(hovered.value)}</strong>
          {unit ? ` ${unit}` : ''}
          {hovered.pct ? ` (${hovered.pct}%)` : ''}
        </div>
        {hovered.total !== undefined && (
          <div className="tooltip-sub">Total: {formatChartValue(hovered.total)}{unit ? ` ${unit}` : ''}</div>
        )}
      </div>
    )
  }

  const renderPieChart = () => {
    const slices = data
      .map((row, idx) => {
        const val = activeSeries.reduce((sum, s) => sum + Number(row[s.key] || 0), 0)
        return {
          label: String(row.label ?? `Item ${idx + 1}`),
          value: Math.max(0, val),
          color: CHART_PALETTE[idx % CHART_PALETTE.length],
        }
      })
      .filter((s) => s.value > 0)

    const total = slices.reduce((sum, s) => sum + s.value, 0)
    if (!total) {
      return <p className="dataops-chart-empty">All values are zero for this selection.</p>
    }

    const cx = 130
    const cy = 130
    const r = 102
    let startAngle = -Math.PI / 2

    return (
      <div className="dataops-pie-layout">
        <div className="dataops-pie-wrap">
          <svg viewBox="0 0 260 260" className="dataops-pie-svg" role="img" aria-label={title} onMouseLeave={() => setHovered(null)}>
            {slices.length === 1 ? (
              <circle
                cx={cx}
                cy={cy}
                r={r}
                fill={slices[0].color}
                stroke="#ffffff"
                strokeWidth="2"
                onMouseEnter={() => setHovered({ label: slices[0].label, value: slices[0].value, pct: '100.0', xPct: 50, yPct: 35 })}
              />
            ) : (
              slices.map((slice, idx) => {
                const angle = (slice.value / total) * Math.PI * 2
                const endAngle = startAngle + angle
                const midAngle = startAngle + angle / 2
                const x1 = cx + r * Math.cos(startAngle)
                const y1 = cy + r * Math.sin(startAngle)
                const x2 = cx + r * Math.cos(endAngle)
                const y2 = cy + r * Math.sin(endAngle)
                const largeArc = angle > Math.PI ? 1 : 0
                const d = `M ${cx} ${cy} L ${x1} ${y1} A ${r} ${r} 0 ${largeArc} 1 ${x2} ${y2} Z`
                startAngle = endAngle
                const pct = ((slice.value / total) * 100).toFixed(1)
                const isHov = hovered?.label === slice.label
                const mx = cx + (r * 0.65) * Math.cos(midAngle)
                const my = cy + (r * 0.65) * Math.sin(midAngle)
                return (
                  <path
                    key={idx}
                    d={d}
                    fill={slice.color}
                    stroke="#ffffff"
                    strokeWidth="2"
                    opacity={hovered && !isHov ? 0.68 : 1}
                    style={{ cursor: 'pointer', transition: 'opacity 0.15s ease' }}
                    onMouseEnter={() =>
                      setHovered({
                        label: slice.label,
                        value: slice.value,
                        pct,
                        xPct: (mx / 260) * 100,
                        yPct: (my / 260) * 100,
                      })
                    }
                  />
                )
              })
            )}
            <circle cx={cx} cy={cy} r={44} fill="#ffffff" pointerEvents="none" />
            <text x={cx} y={cy - 4} textAnchor="middle" className="pie-center-value" pointerEvents="none">
              {formatChartValue(hovered ? hovered.value : total)}
            </text>
            <text x={cx} y={cy + 14} textAnchor="middle" className="pie-center-unit" pointerEvents="none">
              {hovered ? `${hovered.pct}%` : unit || 'total'}
            </text>
          </svg>
          {renderFloatingTooltip()}
        </div>
        <div className="dataops-pie-legend">
          {slices.map((slice, idx) => {
            const pct = ((slice.value / total) * 100).toFixed(1)
            return (
              <div
                key={idx}
                className={`pie-legend-row ${hovered?.label === slice.label ? 'active' : ''}`}
                onMouseEnter={() => setHovered({ label: slice.label, value: slice.value, pct })}
                onMouseLeave={() => setHovered(null)}
              >
                <span className="legend-swatch" style={{ background: slice.color }} />
                <span className="legend-name">{slice.label}</span>
                <span className="legend-val">
                  {formatChartValue(slice.value)} ({pct}%)
                </span>
              </div>
            )
          })}
        </div>
      </div>
    )
  }

  const renderCartesianChart = () => {
    const maxVal = Math.max(
      1,
      ...data.map((row) => {
        if (chartType === 'stacked_bar') {
          return activeSeries.reduce((sum, s) => sum + Number(row[s.key] || 0), 0)
        }
        return Math.max(...activeSeries.map((s) => Number(row[s.key] || 0)))
      })
    )
    const yMax = maxVal * 1.12
    const ticks = [0, 0.25, 0.5, 0.75, 1].map((t) => ({
      val: yMax * t,
      y: padTop + plotH - plotH * t,
    }))
    const stepX = plotW / data.length

    return (
      <div className="dataops-chart-plot-wrap">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="dataops-cartesian-svg"
          role="img"
          aria-label={title}
          onMouseLeave={() => setHovered(null)}
        >
          {ticks.map((tk, i) => (
            <g key={i}>
              <line x1={padLeft} y1={tk.y} x2={width - padRight} y2={tk.y} stroke="#e2e8f0" strokeDasharray={i === 0 ? undefined : '3 3'} />
              <text x={padLeft - 8} y={tk.y + 4} textAnchor="end" className="chart-axis-text">
                {formatChartValue(Math.round(tk.val * 100) / 100)}
              </text>
            </g>
          ))}

          {
            chartType === 'line' &&
            activeSeries.map((s, sIdx) => {
              const color = CHART_PALETTE[sIdx % CHART_PALETTE.length]
              const pts = data.map((row, rIdx) => {
                const v = Number(row[s.key] || 0)
                const x = padLeft + stepX * rIdx + stepX / 2
                const y = padTop + plotH - (v / yMax) * plotH
                return { x, y, v, label: String(row.label ?? '') }
              })
              const polyPoints = pts.map((p) => `${p.x},${p.y}`).join(' ')
              const areaPath =
                pts.length > 0 && activeSeries.length === 1
                  ? `M ${pts[0].x} ${padTop + plotH} L ${pts.map((p) => `${p.x} ${p.y}`).join(' L ')} L ${pts[pts.length - 1].x} ${padTop + plotH} Z`
                  : null

              return (
                <g key={s.key}>
                  {areaPath && <path d={areaPath} fill={color} opacity="0.14" pointerEvents="none" />}
                  <polyline fill="none" stroke={color} strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" points={polyPoints} pointerEvents="none" />
                  {pts.map((p, rIdx) => {
                    const isHov = hovered?.label === p.label && hovered?.series === s.label
                    return (
                      <g key={rIdx}>
                        <circle
                          cx={p.x}
                          cy={p.y}
                          r={12}
                          fill="transparent"
                          style={{ cursor: 'pointer' }}
                          onMouseEnter={() =>
                            setHovered({
                              label: p.label,
                              series: activeSeries.length > 1 ? s.label : '',
                              value: p.v,
                              xPct: (p.x / width) * 100,
                              yPct: (p.y / height) * 100,
                            })
                          }
                        />
                        <circle
                          cx={p.x}
                          cy={p.y}
                          r={isHov ? 6 : 4}
                          fill={color}
                          stroke="#ffffff"
                          strokeWidth="1.5"
                          pointerEvents="none"
                        />
                      </g>
                    )
                  })}
                </g>
              )
            })}

          {chartType === 'stacked_bar' &&
            data.map((row, rIdx) => {
              const barW = Math.min(48, stepX * 0.58)
              const x = padLeft + stepX * rIdx + (stepX - barW) / 2
              let currentBottom = padTop + plotH
              const rowTotal = activeSeries.reduce((sum, s) => sum + Number(row[s.key] || 0), 0)
              return (
                <g key={rIdx}>
                  {activeSeries.map((s, sIdx) => {
                    const v = Math.max(0, Number(row[s.key] || 0))
                    const segH = (v / yMax) * plotH
                    const y = currentBottom - segH
                    currentBottom = y
                    const color = CHART_PALETTE[sIdx % CHART_PALETTE.length]
                    if (segH <= 0) return null
                    const isHov = hovered?.label === String(row.label ?? '') && hovered?.series === s.label
                    return (
                      <rect
                        key={s.key}
                        x={x}
                        y={y}
                        width={barW}
                        height={segH}
                        rx={sIdx === activeSeries.length - 1 ? 4 : 0}
                        fill={color}
                        opacity={hovered && !isHov ? 0.78 : 1}
                        stroke="#ffffff"
                        strokeWidth="0.75"
                        style={{ cursor: 'pointer', transition: 'opacity 0.12s ease' }}
                        onMouseEnter={() =>
                          setHovered({
                            label: String(row.label ?? ''),
                            series: s.label,
                            value: v,
                            total: rowTotal,
                            xPct: ((x + barW / 2) / width) * 100,
                            yPct: (y / height) * 100,
                          })
                        }
                      />
                    )
                  })}
                </g>
              )
            })}

          {
            chartType === 'bar' &&
            data.map((row, rIdx) => {
              const groupW = Math.min(54, stepX * 0.68)
              const singleBarW = groupW / activeSeries.length
              const groupX = padLeft + stepX * rIdx + (stepX - groupW) / 2
              return (
                <g key={rIdx}>
                  {activeSeries.map((s, sIdx) => {
                    const v = Math.max(0, Number(row[s.key] || 0))
                    const barH = (v / yMax) * plotH
                    const x = groupX + sIdx * singleBarW
                    const y = padTop + plotH - barH
                    const color = activeSeries.length === 1 ? CHART_PALETTE[0] : CHART_PALETTE[sIdx % CHART_PALETTE.length]
                    const isHov =
                      hovered?.label === String(row.label ?? '') &&
                      (activeSeries.length === 1 || hovered?.series === s.label)
                    return (
                      <rect
                        key={s.key}
                        x={x}
                        y={y}
                        width={Math.max(4, singleBarW - 2)}
                        height={barH}
                        rx="4"
                        fill={color}
                        opacity={hovered && !isHov ? 0.72 : 1}
                        style={{ cursor: 'pointer', transition: 'opacity 0.12s ease' }}
                        onMouseEnter={() =>
                          setHovered({
                            label: String(row.label ?? ''),
                            series: activeSeries.length > 1 ? s.label : '',
                            value: v,
                            xPct: ((x + Math.max(4, singleBarW - 2) / 2) / width) * 100,
                            yPct: (y / height) * 100,
                          })
                        }
                      />
                    )
                  })}
                </g>
              )
            })
          }

          {
            data.map((row, rIdx) => {
              const x = padLeft + stepX * rIdx + stepX / 2
              const y = padTop + plotH + 18
              const rawLabel = String(row.label ?? '')
              const maxChars = data.length > 9 ? 10 : 14
              const shortLabel = rawLabel.length > maxChars ? `${rawLabel.slice(0, maxChars - 2)}…` : rawLabel
              return (
                <text
                  key={rIdx}
                  x={x}
                  y={y}
                  textAnchor="middle"
                  className="chart-axis-text"
                >
                  {shortLabel}
                </text>
              )
            })
          }
        </svg>
        {renderFloatingTooltip()}
      </div >
    )
  }

  return (
    <div className="dataops-chart-card">
      <div className="dataops-chart-header">
        <span className="dataops-chart-title">{title}</span>
        <span className="dataops-chart-badge">{chartType.replace('_', ' ').toUpperCase()}</span>
      </div>

      {chartType !== 'pie' && activeSeries.length > 1 && (
        <div className="dataops-chart-series-legend">
          {activeSeries.map((s, idx) => (
            <span key={s.key} className="series-legend-item">
              <span className="legend-swatch" style={{ background: CHART_PALETTE[idx % CHART_PALETTE.length] }} />
              <span>{s.label}</span>
            </span>
          ))}
        </div>
      )}

      {chartType === 'pie' ? renderPieChart() : renderCartesianChart()}
    </div>
  )
}

function GcpLogoIcon({ size = 16 }) {
  return (
    <svg width={size} height={size} viewBox="0 -14 256 232" fill="none" aria-hidden="true">
      <path
        fill="#EA4335"
        d="m170.252 56.819 22.253-22.253 1.483-9.37C153.437-11.677 88.976-7.496 52.42 33.92 42.267 45.423 34.734 59.764 30.717 74.573l7.97-1.123 44.505-7.34 3.436-3.513c19.797-21.742 53.27-24.667 76.128-6.168l7.496.39Z"
      />
      <path
        fill="#4285F4"
        d="M224.205 73.918a100.249 100.249 0 0 0-30.217-48.722l-31.232 31.232a55.515 55.515 0 0 1 20.379 44.037v5.544c15.35 0 27.797 12.445 27.797 27.796 0 15.352-12.446 27.485-27.797 27.485h-55.671l-5.466 5.934v33.34l5.466 5.231h55.67c39.93.311 72.553-31.494 72.864-71.424a72.303 72.303 0 0 0-31.793-60.453"
      />
      <path
        fill="#34A853"
        d="M71.87 205.796h55.593V161.29H71.87a27.275 27.275 0 0 1-11.399-2.498l-7.887 2.42-22.409 22.253-1.952 7.574c12.567 9.489 27.9 14.825 43.647 14.757"
      />
      <path
        fill="#FBBC05"
        d="M71.87 61.425C31.94 61.664-.237 94.228.001 134.159a72.301 72.301 0 0 0 28.222 56.88l32.248-32.246c-13.99-6.322-20.208-22.786-13.887-36.776 6.32-13.99 22.786-20.208 36.775-13.888a27.796 27.796 0 0 1 13.887 13.888l32.248-32.248A72.224 72.224 0 0 0 71.87 61.425"
      />
    </svg>
  )
}

function AwsLogoIcon({ size = 16 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M17.5 15.2H6.8a4.2 4.2 0 0 1-.4-8.38 5.4 5.4 0 0 1 10.42-1.15A3.85 3.85 0 0 1 17.5 15.2Z"
        fill="#FFF7ED"
        stroke="#232F3E"
        strokeWidth="1.7"
        strokeLinejoin="round"
      />
      <path
        d="M4.8 18.2c4.1 2.55 10.1 2.65 14.2 0.15"
        stroke="#FF9900"
        strokeWidth="2.0"
        strokeLinecap="round"
      />
      <path
        d="M16.9 17.5l2.35.65-.5 2.3"
        stroke="#FF9900"
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

export default function StudioApp() {
  // 1. Auth & Service State
  const [authUser, setAuthUser] = useState({
    username: 'dev',
    role: 'developer',
    displayName: 'Cloud Developer'
  })
  const [usernameInput, setUsernameInput] = useState('')
  const [passwordInput, setPasswordInput] = useState('')
  const [loginError, setLoginError] = useState('')
  const [selectedService, setSelectedService] = useState('taas')
  const [selectedCloud, setSelectedCloud] = useState('gcp')
  const [dropdownOpen, setDropdownOpen] = useState(false)
  const dropdownRef = useRef(null)

  // 2. Right Panel & Left Sidebar State (Minimize + Maximize + Cursor Drag Width)
  const [sidebarCollapsed, setSidebarCollapsed] = useState(
    () => typeof window !== 'undefined' && window.innerWidth < 1280
  )
  const [panelCollapsed, setPanelCollapsed] = useState(false)
  const [codeMaximized, setCodeMaximized] = useState(false)
  const [panelWidthPct, setPanelWidthPct] = useState(54)
  const [isDraggingPanel, setIsDraggingPanel] = useState(false)
  const workspaceContainerRef = useRef(null)
  const [taasRightTab, setTaasRightTab] = useState('editor')

  // 3. Chat Sessions State (Strictly isolated per service: 'taas' vs 'dataops')
  const [chatSessions, setChatSessions] = useState([
    { id: 'taas-session-1', title: 'New Infrastructure Chat', service: 'taas', createdAt: 'Just now', messages: [] },
    { id: 'dataops-session-1', title: 'New DataOps Query', service: 'dataops', createdAt: 'Just now', messages: [] }
  ])
  const [activeSessionByService, setActiveSessionByService] = useState({
    taas: 'taas-session-1',
    dataops: 'dataops-session-1'
  })
  const [inputByService, setInputByService] = useState({ taas: '', dataops: '' })
  const [loadingByService, setLoadingByService] = useState({ taas: false, dataops: false })
  const taasChatEndRef = useRef(null)
  const deletedDataOpsSessionsRef = useRef(new Set())

  const serviceSessions = chatSessions.filter((s) => (s.service || 'taas') === selectedService)
  const activeSessionId = activeSessionByService[selectedService] || serviceSessions[0]?.id || ''
  const activeSession =
    serviceSessions.find((s) => s.id === activeSessionId) || serviceSessions[0] || chatSessions[0]
  const taasMessages = activeSession ? activeSession.messages : []
  const taasInput = inputByService[selectedService] || ''
  const setTaasInput = (val) =>
    setInputByService((prev) => ({
      ...prev,
      [selectedService]: typeof val === 'function' ? val(prev[selectedService] || '') : val
    }))
  const taasLoading = Boolean(loadingByService[selectedService])
  const setServiceLoading = (svc, isLoading) =>
    setLoadingByService((prev) => ({ ...prev, [svc]: isLoading }))
  const setTaasLoading = (isLoading) => setServiceLoading('taas', isLoading)

  // 4. Pre-Plan Editor, Approval Gate, Docs & Resources State
  const [artifactFiles, setArtifactFiles] = useState(DEFAULT_STARTER_FILES)
  const [selectedFile, setSelectedFile] = useState('bucket.tf')
  const [editorContent, setEditorContent] = useState(DEFAULT_STARTER_FILES['bucket.tf'].content)
  const [editorDirty, setEditorDirty] = useState(false)
  const [savingFile, setSavingFile] = useState(false)
  const [editorStatusMsg, setEditorStatusMsg] = useState('')
  const [fileFilter, setFileFilter] = useState('')
  const [copiedCode, setCopiedCode] = useState(false)
  const [isEditingCode, setIsEditingCode] = useState(false)
  const codeTextareaRef = useRef(null)

  const [pendingPlan, setPendingPlan] = useState(null)
  const [approvalDecision, setApprovalDecision] = useState('apply')
  const [approvalDropdownOpen, setApprovalDropdownOpen] = useState(false)
  const approvalDropdownRef = useRef(null)
  const [runningPlanOrApply, setRunningPlanOrApply] = useState(false)

  const [taasResources, setTaasResources] = useState({ active: {}, deactivated: {}, active_count: 0 })
  const [loadingResources, setLoadingResources] = useState(false)
  const [resourceFilter, setResourceFilter] = useState('all')
  const [resourceSearch, setResourceSearch] = useState('')
  const [resourceSelectMode, setResourceSelectMode] = useState(false)
  const [selectedResourceKeys, setSelectedResourceKeys] = useState([])

  // 1-Click TaaS Umbrella Accordion & Chat Follow-up State
  const [openUmbrella, setOpenUmbrella] = useState('data')
  const [pendingOneClickItem, setPendingOneClickItem] = useState(null)

  // Close service and approval dropdowns on outside click
  useEffect(() => {
    const onDocClick = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setDropdownOpen(false)
      }
      if (approvalDropdownRef.current && !approvalDropdownRef.current.contains(e.target)) {
        setApprovalDropdownOpen(false)
      }
    }
    document.addEventListener('mousedown', onDocClick)
    return () => document.removeEventListener('mousedown', onDocClick)
  }, [])

  // Cursor-drag resize handler for right sidecar panel
  useEffect(() => {
    if (!isDraggingPanel) return
    const onMove = (e) => {
      const box = workspaceContainerRef.current?.getBoundingClientRect()
      if (!box || box.width <= 0) return
      const pct = ((box.right - e.clientX) / box.width) * 100
      setPanelWidthPct(Math.min(82, Math.max(26, pct)))
    }
    const onUp = () => {
      setIsDraggingPanel(false)
      document.body.style.cursor = ''
      document.body.style.userSelect = ''
    }
    document.body.style.cursor = 'col-resize'
    document.body.style.userSelect = 'none'
    window.addEventListener('mousemove', onMove)
    window.addEventListener('mouseup', onUp)
    return () => {
      window.removeEventListener('mousemove', onMove)
      window.removeEventListener('mouseup', onUp)
      document.body.style.cursor = ''
      document.body.style.userSelect = ''
    }
  }, [isDraggingPanel])


  useEffect(() => {
    taasChatEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [taasMessages])

  useEffect(() => {
    if (authUser?.role === 'developer') {
      fetchTaasArtifacts()
      fetchTaasResources()
    }
  }, [authUser])

  const updateSessionMessages = (targetSessionId, updater) => {
    setChatSessions((prev) =>
      prev.map((s) => {
        if (s.id !== targetSessionId) return s
        const nextMsgs = typeof updater === 'function' ? updater(s.messages) : updater
        const firstUser = nextMsgs.find((m) => m.role === 'user')
        const title = firstUser
          ? firstUser.content.slice(0, 34) + (firstUser.content.length > 34 ? '...' : '')
          : s.title
        return { ...s, messages: nextMsgs, title }
      })
    )
  }

  const updateActiveSessionMessages = (updater) => {
    updateSessionMessages(activeSessionId, updater)
  }

  const handleSelectService = (nextService) => {
    setSelectedService(nextService)
    setDropdownOpen(false)
    const existingForService = chatSessions.filter((s) => (s.service || 'taas') === nextService)
    if (existingForService.length === 0) {
      const freshId = `${nextService}-${Date.now()}`
      const freshSession = {
        id: freshId,
        title: nextService === 'dataops' ? 'New DataOps Query' : 'New Infrastructure Chat',
        service: nextService,
        createdAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        messages: []
      }
      setChatSessions((prev) => [freshSession, ...prev])
      setActiveSessionByService((prev) => ({ ...prev, [nextService]: freshId }))
    } else if (!existingForService.some((s) => s.id === activeSessionByService[nextService])) {
      setActiveSessionByService((prev) => ({ ...prev, [nextService]: existingForService[0].id }))
    }
  }

  const resetDataOpsBackendSession = (sessionId) => {
    if (!sessionId) return
    deletedDataOpsSessionsRef.current.add(sessionId)
    axios.post(`${API_BASE}/api/dataops/session/reset`, { session_id: sessionId }).catch(() => {})
  }

  const handleNewChat = () => {
    const newId =
      selectedService === 'dataops'
        ? `dataops-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`
        : `${selectedService}-${Date.now()}`
    const newSession = {
      id: newId,
      title: selectedService === 'dataops' ? 'New DataOps Query' : 'New Infrastructure Chat',
      service: selectedService,
      createdAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      messages: []
    }
    setChatSessions((prev) => [newSession, ...prev])
    setActiveSessionByService((prev) => ({ ...prev, [selectedService]: newId }))
    if (selectedService === 'taas') {
      setPendingOneClickItem(null)
      setPendingPlan(null)
    } else if (selectedService === 'dataops') {
      setInputByService((prev) => ({ ...prev, dataops: '' }))
      setServiceLoading('dataops', false)
    }
  }

  const handleDeleteChatSession = (e, idToDelete) => {
    e.stopPropagation()
    const currentSvcSessions = chatSessions.filter((s) => (s.service || 'taas') === selectedService)
    if (selectedService === 'dataops') {
      resetDataOpsBackendSession(idToDelete)
    }
    if (currentSvcSessions.length <= 1) {
      const freshId =
        selectedService === 'dataops'
          ? `dataops-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`
          : `${selectedService}-${Date.now()}`
      const freshSession = {
        id: freshId,
        title: selectedService === 'dataops' ? 'New DataOps Query' : 'New Infrastructure Chat',
        service: selectedService,
        createdAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        messages: []
      }
      setChatSessions((prev) => [freshSession, ...prev.filter((s) => s.id !== idToDelete)])
      setActiveSessionByService((prev) => ({ ...prev, [selectedService]: freshId }))
      if (selectedService === 'dataops') {
        setInputByService((prev) => ({ ...prev, dataops: '' }))
        setServiceLoading('dataops', false)
      }
      return
    }
    const remainingForService = currentSvcSessions.filter((s) => s.id !== idToDelete)
    setChatSessions((prev) => prev.filter((s) => s.id !== idToDelete))
    if (activeSessionId === idToDelete) {
      setActiveSessionByService((prev) => ({ ...prev, [selectedService]: remainingForService[0].id }))
      if (selectedService === 'dataops') {
        setInputByService((prev) => ({ ...prev, dataops: '' }))
        setServiceLoading('dataops', false)
      }
    }
  }

  const authenticate = (user, pass) => {
    const u = user.trim().toLowerCase()
    const p = pass.trim()
    if (u === 'dev' && p === 'dev') {
      setAuthUser({ username: 'dev', role: 'developer', displayName: 'Cloud Developer' })
      setSelectedService('taas')
      setLoginError('')
    } else {
      setLoginError('Use dev / dev to access the Developer Studio.')
    }
  }

  const normalizeBackendFiles = (incomingFiles, rawFiles = {}, provider = selectedCloud) => {
    const isAws = provider === 'aws'
    const baseStarters = isAws ? AWS_DEFAULT_STARTER_FILES : DEFAULT_STARTER_FILES
    const merged = { ...baseStarters }
    if (incomingFiles && typeof incomingFiles === 'object') {
      Object.entries(incomingFiles).forEach(([fname, val]) => {
        if (typeof val === 'string') {
          merged[fname] = {
            ...(merged[fname] || {}),
            content: val,
            source: `artifacts/${provider}`,
            source_path: `artifacts/${provider}/${fname}`,
            is_artifact: true
          }
        } else if (val && typeof val === 'object') {
          merged[fname] = {
            ...(merged[fname] || {}),
            ...val,
            content: val.content || merged[fname]?.content || ''
          }
        }
      })
    }
    if (rawFiles && typeof rawFiles === 'object') {
      Object.entries(rawFiles).forEach(([fname, txt]) => {
        if (typeof txt === 'string' && txt.trim()) {
          merged[fname] = { ...(merged[fname] || {}), content: txt }
        }
      })
    }
    return merged
  }

  const fetchTaasArtifacts = async (
    preferredFile = null,
    forceSync = false,
    providerOverride = null,
    restorePending = false
  ) => {
    const prov = providerOverride || selectedCloud
    try {
      const res = await axios.get(`${API_BASE}/api/taas/artifacts`, {
        params: forceSync ? { sync: true, provider: prov } : { provider: prov }
      })
      const merged = normalizeBackendFiles(res.data.files, res.data.raw_files, prov)
      setArtifactFiles(merged)
      const targetFile = preferredFile || selectedFile
      if (merged[targetFile] && (!editorDirty || forceSync)) {
        setEditorContent(merged[targetFile].content)
        if (forceSync) setEditorDirty(false)
      }
      if (restorePending) {
        if (res.data.pending_plan?.status === 'AWAITING_APPROVAL' && res.data.pending_plan?.provider === prov) {
          setPendingPlan(res.data.pending_plan)
        } else {
          setPendingPlan(null)
        }
      }
    } catch (err) {
      console.warn('Using starter templates:', err.message)
    }
  }

  const fetchTaasResources = async (forceSync = false, providerOverride = null) => {
    const prov = providerOverride || selectedCloud
    setLoadingResources(true)
    try {
      const res = await axios.get(`${API_BASE}/api/taas/resources`, {
        params: forceSync ? { sync: true, provider: prov } : { provider: prov }
      })
      setTaasResources(res.data)
    } catch (err) {
      console.warn('Could not load resources:', err.message)
    } finally {
      setLoadingResources(false)
    }
  }

  const handleSelectCloudProvider = async (nextCloud) => {
    if (nextCloud === selectedCloud) return
    const defaultFile = nextCloud === 'aws' ? 'ec2.tf' : 'bucket.tf'
    const baseStarters = nextCloud === 'aws' ? AWS_DEFAULT_STARTER_FILES : DEFAULT_STARTER_FILES
    setSelectedCloud(nextCloud)
    setOpenUmbrella(nextCloud === 'aws' ? 'compute' : 'data')
    setPendingOneClickItem(null)
    setPendingPlan(null)
    setArtifactFiles(baseStarters)
    setSelectedFile(defaultFile)
    setEditorContent(baseStarters[defaultFile]?.content || '')
    setEditorDirty(false)
    setEditorStatusMsg('')
    setFileFilter('')
    setResourceSelectMode(false)
    setSelectedResourceKeys([])
    await fetchTaasArtifacts(defaultFile, false, nextCloud, false)
    await fetchTaasResources(false, nextCloud)
  }

  const handleSyncTerraformState = async (preferredFile = null, providerOverride = null) => {
    const prov = providerOverride || selectedCloud
    const targetFile = preferredFile || selectedFile
    setLoadingResources(true)
    setEditorStatusMsg('Syncing remote GCS Terraform state & HCL artifacts...')
    try {
      const res = await axios.post(`${API_BASE}/api/taas/sync`, null, {
        params: { provider: prov }
      })
      const merged = normalizeBackendFiles(res.data.files, res.data.raw_files, prov)
      setArtifactFiles(merged)
      if (merged[targetFile]) {
        setEditorContent(merged[targetFile].content)
        setEditorDirty(false)
      }
      if (res.data.resources) {
        setTaasResources(res.data.resources)
      } else {
        await fetchTaasResources(false, prov)
      }
      if (res.data.pending_plan?.status === 'AWAITING_APPROVAL') {
        setPendingPlan(res.data.pending_plan)
      } else {
        setPendingPlan(null)
      }
      const activeCount =
        res.data.sync_result?.synced_count ??
        res.data.sync_result?.active_in_state ??
        res.data.resources?.active_count ??
        0
      setEditorStatusMsg(`✓ Synced with remote GCS state (${activeCount} active resources in state).`)
    } catch (err) {
      setEditorStatusMsg(`Sync failed: ${err.response?.data?.detail || err.message}`)
    } finally {
      setLoadingResources(false)
    }
  }

  const handleEditorKeyDown = (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
      e.preventDefault()
      if (!savingFile) {
        handleSaveArtifactCode()
      }
      return
    }
    if ((e.ctrlKey || e.metaKey) && (e.key === '/' || e.code === 'Slash')) {
      e.preventDefault()
      const textarea = e.target
      const start = textarea.selectionStart
      const end = textarea.selectionEnd
      const value = editorContent || ''

      const lineStart = value.lastIndexOf('\n', start - 1) + 1
      const effectiveEnd = end > start && value[end - 1] === '\n' ? end - 1 : end
      const nextNewline = value.indexOf('\n', effectiveEnd)
      const lineEnd = nextNewline === -1 ? value.length : nextNewline

      const block = value.slice(lineStart, lineEnd)
      const lines = block.split('\n')
      const nonEmptyLines = lines.filter((l) => l.trim().length > 0)
      const allCommented =
        nonEmptyLines.length > 0 && nonEmptyLines.every((l) => /^\s*#/.test(l))

      const updatedLines = allCommented
        ? lines.map((l) => l.replace(/^(\s*)# ?/, '$1'))
        : lines.map((l) => (l.trim().length === 0 && lines.length > 1 ? l : `# ${l}`))

      const newBlock = updatedLines.join('\n')
      const newValue = value.slice(0, lineStart) + newBlock + value.slice(lineEnd)

      setEditorContent(newValue)
      setEditorDirty(true)

      requestAnimationFrame(() => {
        if (start === end) {
          const delta = newBlock.length - block.length
          const newCursor = Math.max(lineStart, start + delta)
          textarea.setSelectionRange(newCursor, newCursor)
        } else {
          textarea.setSelectionRange(lineStart, lineStart + newBlock.length)
        }
      })
    }
  }

  const handleSelectArtifactFile = (fileName) => {
    setSelectedFile(fileName)
    setEditorDirty(false)
    setEditorStatusMsg('')
    setIsEditingCode(false)
    const defaultMap = selectedCloud === 'aws' ? AWS_DEFAULT_STARTER_FILES : DEFAULT_STARTER_FILES
    const fileObj = artifactFiles[fileName] || defaultMap[fileName]
    setEditorContent(fileObj ? fileObj.content : '')
  }

  const handleToggleEditCode = () => {
    setIsEditingCode((prev) => {
      const next = !prev
      if (next) {
        requestAnimationFrame(() => codeTextareaRef.current?.focus())
      }
      return next
    })
  }

  const HCL_KEYWORDS = new Set([
    'resource', 'data', 'variable', 'output', 'locals', 'provider',
    'terraform', 'module', 'required_providers', 'required_version',
    'backend', 'for_each', 'count', 'lifecycle', 'dynamic', 'content'
  ])
  const HCL_LITERALS = new Set(['true', 'false', 'null'])

  const renderHclHighlightTokens = (lineText) => {
    if (!lineText) return '\u00A0'
    if (/^\s*(?:#|\/\/)/.test(lineText)) {
      return <span className="hcl-token-comment">{lineText}</span>
    }

    const tokens = []
    let i = 0
    let plain = ''
    const flushPlain = () => {
      if (plain) {
        tokens.push(<span key={`p-${tokens.length}`}>{plain}</span>)
        plain = ''
      }
    }

    while (i < lineText.length) {
      const ch = lineText[i]
      if (ch === '#' || (ch === '/' && lineText[i + 1] === '/')) {
        flushPlain()
        tokens.push(
          <span key={`c-${tokens.length}`} className="hcl-token-comment">
            {lineText.slice(i)}
          </span>
        )
        break
      }
      if (ch === '"') {
        flushPlain()
        let end = i + 1
        while (end < lineText.length) {
          if (lineText[end] === '\\' && end + 1 < lineText.length) {
            end += 2
            continue
          }
          if (lineText[end] === '"') {
            end += 1
            break
          }
          end += 1
        }
        tokens.push(
          <span key={`s-${tokens.length}`} className="hcl-token-string">
            {lineText.slice(i, end)}
          </span>
        )
        i = end
        continue
      }
      if (/[A-Za-z_]/.test(ch)) {
        let end = i + 1
        while (end < lineText.length && /[A-Za-z0-9_-]/.test(lineText[end])) {
          end += 1
        }
        const word = lineText.slice(i, end)
        if (HCL_KEYWORDS.has(word) || HCL_LITERALS.has(word)) {
          flushPlain()
          tokens.push(
            <span
              key={`k-${tokens.length}`}
              className={HCL_KEYWORDS.has(word) ? 'hcl-token-keyword' : 'hcl-token-literal'}
            >
              {word}
            </span>
          )
        } else {
          plain += word
        }
        i = end
        continue
      }
      plain += ch
      i += 1
    }
    flushPlain()
    return tokens.length > 0 ? tokens : '\u00A0'
  }

  const renderHclLineTokens = (lineText) => {
    if (!lineText) return '\u00A0'
    const isComment = /^\s*#/.test(lineText)
    const parts = lineText.split(/(\s+)/)
    return parts.map((part, pIdx) => {
      if (!part) return null
      if (/^\s+$/.test(part)) {
        return <span key={pIdx}>{part}</span>
      }
      if (part.includes('/')) {
        const segs = part.split('/')
        return (
          <span key={pIdx} className={isComment ? 'hcl-token-comment' : undefined}>
            {segs.map((seg, sIdx) => {
              const isLast = sIdx === segs.length - 1
              const label = isLast ? seg : `${seg}/`
              return (
                <span key={sIdx}>
                  {label && <span className="hcl-nowrap-segment">{label}</span>}
                  {!isLast && <wbr />}
                </span>
              )
            })}
          </span>
        )
      }
      return (
        <span
          key={pIdx}
          className={`hcl-nowrap-segment ${isComment ? 'hcl-token-comment' : ''}`}
        >
          {part}
        </span>
      )
    })
  }

  const handleCopyEditorCode = async () => {
    if (!editorContent) return
    try {
      await navigator.clipboard.writeText(editorContent)
      setCopiedCode(true)
      setTimeout(() => setCopiedCode(false), 1500)
    } catch {
      // Clipboard API unavailable
    }
  }

  const handleSaveArtifactCode = async () => {
    setSavingFile(true)
    setEditorStatusMsg('Saving & formatting...')
    try {
      const res = await axios.post(`${API_BASE}/api/taas/artifacts/update`, {
        file_name: selectedFile,
        code_content: editorContent,
        provider: selectedCloud
      })
      if (res.data.status === 'SUCCESS') {
        setEditorContent(res.data.content || res.data.updated_content || editorContent)
        setEditorDirty(false)
        setEditorStatusMsg(`✓ Saved to artifacts/${selectedCloud}/${selectedFile}.`)
        if (res.data.files) {
          setArtifactFiles(normalizeBackendFiles(res.data.files, res.data.raw_files, selectedCloud))
        }
        return true
      } else {
        setEditorStatusMsg(`Error: ${res.data.message}`)
        return false
      }
    } catch (err) {
      setEditorStatusMsg(`Save failed: ${err.response?.data?.detail || err.message}`)
      return false
    } finally {
      setSavingFile(false)
    }
  }

  const formatCompactPlanOutput = (rawText, fallbackSummary = '') => {
    const source = (rawText || fallbackSummary || '').trim()
    if (!source) return 'Plan generated and ready for review.'
    const keyAttrs = /^(?:[+-~]\s+)?(name|bucket|database_name|table_type|dataset_id|table_id|project|location|region|aws_region|zone|machine_type|instance_type|ami|associate_public_ip_address|runtime|entry_point|database_version|tier|storage_class|topic|topic_arn|protocol|endpoint|force_destroy|uniform_bucket_level_access|deletion_protection)\s*=/
    const lines = source.split('\n')
    const kept = []
    let insideResource = false
    for (const line of lines) {
      const trimmed = line.trim()
      if (trimmed.startsWith('# ') && (trimmed.includes('will be ') || trimmed.includes('must be '))) {
        if (insideResource) {
          kept.push('  }')
          kept.push('')
          insideResource = false
        }
        kept.push(trimmed)
      } else if (/^[+-~]?\s*resource\s+"[^"]+"\s+"[^"]+"\s*\{/.test(trimmed)) {
        kept.push(trimmed)
        insideResource = true
      } else if (insideResource && keyAttrs.test(trimmed)) {
        kept.push('  ' + trimmed)
      } else if (trimmed.startsWith('Plan:')) {
        if (insideResource) {
          kept.push('  }')
          insideResource = false
        }
        kept.push('')
        kept.push(trimmed)
      }
    }
    if (insideResource) kept.push('  }')
    return kept.length > 0 ? kept.join('\n') : source.split('\n').slice(0, 12).join('\n')
  }

  const formatCompactApplyOutput = (rawText) => {
    const source = (rawText || '').trim()
    if (!source) return 'Changes applied to GCP and remote state updated.'
    const kept = source
      .split('\n')
      .map((l) => l.trim())
      .filter((l) =>
        l.includes('Creating...') ||
        l.includes('Creation complete') ||
        l.includes('Destroying...') ||
        l.includes('Destruction complete') ||
        l.includes('Modifying...') ||
        l.includes('Modifications complete') ||
        l.startsWith('Apply complete!')
      )
    return kept.length > 0 ? kept.join('\n') : source.split('\n').slice(-6).join('\n')
  }

  const handleRunTerraformPlan = async () => {
    const currentMeta = artifactFiles[selectedFile]
    const isSharedConfigFile = ['main.tf', 'variables.tf', 'terraform.tfvars', 'function.py'].includes(selectedFile)
    if (editorDirty || (!isSharedConfigFile && currentMeta && !currentMeta.is_artifact)) {
      const savedOk = await handleSaveArtifactCode()
      if (!savedOk) return
    }
    setIsEditingCode(false)
    setRunningPlanOrApply(true)
    const planProv = selectedCloud
    updateActiveSessionMessages((prev) => [
      ...prev,
      { role: 'user', provider: planProv, content: `Run \`terraform plan\` on \`artifacts/${planProv}/${selectedFile}\`` }
    ])
    try {
      const res = await axios.post(`${API_BASE}/api/taas/plan`, {
        file_name: selectedFile,
        provider: planProv
      })
      const data = res.data
      const respProv = data.provider || data.active_provider || planProv
      if (data.status === 'AWAITING_APPROVAL') {
        const planObj = data.pending_plan || {
          plan_id: data.plan_id || data.request_id,
          request_id: data.request_id || data.plan_id,
          plan_sha256: data.plan_sha256,
          status: 'AWAITING_APPROVAL',
          plan_summary: data.plan_summary
        }
        setPendingPlan(planObj)
        const compactPlan = formatCompactPlanOutput(data.plan_output || data.plan_summary, planObj.plan_summary)
        updateActiveSessionMessages((prev) => [
          ...prev,
          {
            role: 'assistant',
            provider: respProv,
            content:
              `### Terraform Plan Summary (\`${(planObj.plan_id || '').slice(0, 8)}\`)\n\n` +
              `\`\`\`hcl\n${compactPlan}\n\`\`\`\n\n` +
              `Use the **Approval Gate** below to select **\`apply\`** or **\`dont apply\`**.`
          }
        ])
      } else {
        updateActiveSessionMessages((prev) => [
          ...prev,
          {
            role: 'assistant',
            provider: respProv,
            content: `### Plan Status: \`${data.status}\`\n\n${data.message || ''}\n\n\`\`\`\n${data.details || ''}\n\`\`\``
          }
        ])
      }
      await fetchTaasArtifacts(selectedFile, false, planProv)
    } catch (err) {
      updateActiveSessionMessages((prev) => [
        ...prev,
        { role: 'assistant', provider: planProv, content: `Error running terraform plan: ${err.response?.data?.detail || err.message}` }
      ])
    } finally {
      setRunningPlanOrApply(false)
    }
  }

  const handleConfirmPlanDecision = async () => {
    if (!pendingPlan) return
    setRunningPlanOrApply(true)
    const reqProv = pendingPlan.provider || selectedCloud
    updateActiveSessionMessages((prev) => [
      ...prev,
      { role: 'user', provider: reqProv, content: `Approval Gate Decision: **${approvalDecision}** for plan \`${(pendingPlan.plan_id || '').slice(0, 8)}\`` }
    ])
    try {
      const res = await axios.post(`${API_BASE}/api/taas/approve`, {
        decision: approvalDecision,
        plan_id: pendingPlan.plan_id,
        request_id: pendingPlan.request_id || pendingPlan.plan_id,
        plan_sha256: pendingPlan.plan_sha256,
        provider: reqProv
      })
      const data = res.data
      const decisionProv = data.provider || reqProv
      if (data.status === 'SUCCESS') {
        const compactApply = formatCompactApplyOutput(data.apply_output)
        updateActiveSessionMessages((prev) => [
          ...prev,
          {
            role: 'assistant',
            provider: decisionProv,
            content:
              `### Terraform Apply Succeeded (\`${(data.plan_id || '').slice(0, 8)}\`)\n\n${data.message}\n\n` +
              `\`\`\`\n${compactApply}\n\`\`\``
          }
        ])
        setPendingPlan(null)
      } else if (data.status === 'CANCELLED') {
        updateActiveSessionMessages((prev) => [
          ...prev,
          { role: 'assistant', provider: decisionProv, content: `### Plan Cancelled (\`${(data.plan_id || '').slice(0, 8)}\`)\n\n${data.message}` }
        ])
        setPendingPlan(null)
      } else {
        const errDetail = data.details ? `\n\n\`\`\`\n${data.details}\n\`\`\`` : ''
        updateActiveSessionMessages((prev) => [
          ...prev,
          { role: 'assistant', provider: decisionProv, content: `### Apply Status: \`${data.status}\`\n\n${data.message || ''}${errDetail}` }
        ])
        if (data.status === 'BLOCKED') {
          setPendingPlan(null)
        }
      }
      if (data.files && data.sync_result) {
        const merged = normalizeBackendFiles(data.files, data.raw_files, decisionProv)
        setArtifactFiles(merged)
        const targetEditorFile = data.active_file && merged[data.active_file] ? data.active_file : selectedFile
        if (targetEditorFile && merged[targetEditorFile]) {
          setSelectedFile(targetEditorFile)
          setEditorContent(merged[targetEditorFile].content)
          setEditorDirty(false)
        }
        const syncedCount = data.sync_result?.synced_count ?? data.sync_result?.active_in_state ?? 0
        setEditorStatusMsg(`✓ Synced with remote GCS state (${syncedCount} active resources in state).`)
        await fetchTaasResources(false, decisionProv)
        await fetchTaasResources(data.sync_result?.status !== 'SUCCESS', decisionProv)
      } else {
        await handleSyncTerraformState(selectedFile, decisionProv)
        await handleSyncTerraformState(data.active_file || selectedFile, decisionProv)
      }
    } catch (err) {
      updateActiveSessionMessages((prev) => [
        ...prev,
        { role: 'assistant', provider: reqProv, content: `Error confirming plan: ${err.response?.data?.detail || err.message}` }
      ])
    } finally {
      setRunningPlanOrApply(false)
    }
  }

  const handleChatSend = async (customPrompt = null) => {
    const targetService = selectedService
    const targetSessionId = activeSessionId
    const targetCloud = selectedCloud
    const promptText = (customPrompt ?? (inputByService[targetService] || '')).trim()
    if (!promptText || loadingByService[targetService]) return

    updateSessionMessages(targetSessionId, (prev) => [
      ...prev,
      targetService === 'taas'
        ? { role: 'user', provider: targetCloud, content: promptText }
        : { role: 'user', content: promptText }
    ])
    if (!customPrompt) {
      setInputByService((prev) => ({ ...prev, [targetService]: '' }))
    }
    setServiceLoading(targetService, true)

    if (targetService === 'dataops') {
      try {
        const res = await axios.post(`${API_BASE}/api/dataops/chat`, {
          message: promptText,
          session_id: targetSessionId
        })
        if (deletedDataOpsSessionsRef.current.has(targetSessionId)) return
        updateSessionMessages(targetSessionId, (prev) => [
          ...prev,
          {
            role: 'assistant',
            content: res.data.response || 'Completed.',
            chart: res.data.chart || null
          }
        ])
      } catch (err) {
        if (deletedDataOpsSessionsRef.current.has(targetSessionId)) return
        updateSessionMessages(targetSessionId, (prev) => [
          ...prev,
          { role: 'assistant', content: `Error querying Agentic DataOps: ${err.message}` }
        ])
      } finally {
        if (!deletedDataOpsSessionsRef.current.has(targetSessionId)) {
          setServiceLoading('dataops', false)
        }
      }
      return
    }

    const outboundMessage =
      pendingOneClickItem && !customPrompt
        ? pendingOneClickItem.buildAgentPrompt(promptText)
        : promptText
    if (pendingOneClickItem) {
      setPendingOneClickItem(null)
    }

    try {
      const res = await axios.post(`${API_BASE}/api/taas/chat`, {
        message: outboundMessage,
        session_id: targetSessionId,
        provider: targetCloud
      })
      const respCloud = res.data.provider || res.data.active_provider || targetCloud
      updateSessionMessages(targetSessionId, (prev) => [
        ...prev,
        { role: 'assistant', provider: respCloud, content: res.data.response || 'Completed.' }
      ])
      if (respCloud && respCloud !== selectedCloud) {
        setSelectedCloud(respCloud)
      }
      const merged = normalizeBackendFiles(res.data.files, res.data.raw_files, respCloud)
      setArtifactFiles(merged)
      const activeFile = res.data.active_file || (respCloud === 'aws' ? 'ec2.tf' : selectedFile)
      if (merged[activeFile]) {
        setSelectedFile(activeFile)
        setEditorContent(merged[activeFile].content)
        setEditorDirty(false)
      }
      if (res.data.pending_plan?.status === 'AWAITING_APPROVAL') {
        setPendingPlan(res.data.pending_plan)
      } else {
        setPendingPlan(null)
      }
      fetchTaasResources(false, respCloud)
    } catch (err) {
      updateSessionMessages(targetSessionId, (prev) => [
        ...prev,
        { role: 'assistant', provider: targetCloud, content: `Error communicating with TaaS Agent: ${err.response?.data?.detail || err.message}` }
      ])
    } finally {
      setServiceLoading('taas', false)
    }
  }

  const handleOpenResourcePrompt = (item) => {
    const itemProv = item.provider || selectedCloud
    if (item.defaultFile && artifactFiles[item.defaultFile]) {
      handleSelectArtifactFile(item.defaultFile)
    }
    setPendingOneClickItem(item)
    updateActiveSessionMessages((prev) => [
      ...prev,
      { role: 'user', provider: itemProv, content: item.userTrigger },
      { role: 'assistant', provider: itemProv, content: item.assistantAsk }
    ])
  }

  const handleDeactivateResource = async (category, resourceName, datasetId = null) => {
    const resProv = CATEGORY_METADATA[category]?.provider || selectedCloud
    setLoadingResources(true)
    setRunningPlanOrApply(true)
    setTaasLoading(true)
    updateActiveSessionMessages((prev) => [
      ...prev,
      { role: 'user', provider: resProv, content: `Deactivate \`${category}.${resourceName}\` and generate Terraform destroy plan` }
    ])
    try {
      const res = await axios.post(`${API_BASE}/api/taas/resources/deactivate`, {
        resource_category: category,
        resource_name: resourceName,
        dataset_id: datasetId,
        provider: resProv
      })
      const data = res.data
      if (data.status === 'AWAITING_APPROVAL') {
        const planObj = data.pending_plan || {
          plan_id: data.plan_id || data.request_id,
          request_id: data.request_id || data.plan_id,
          plan_sha256: data.plan_sha256,
          status: 'AWAITING_APPROVAL',
          plan_summary: data.plan_summary
        }
        setPendingPlan(planObj)
        const compactPlan = formatCompactPlanOutput(data.plan_output || data.plan_summary, planObj.plan_summary)
        updateActiveSessionMessages((prev) => [
          ...prev,
          {
            role: 'assistant',
            provider: resProv,
            content:
              `### Deactivation Plan Summary (\`${(planObj.plan_id || '').slice(0, 8)}\`)\n\n` +
              `- **Resource:** \`${category}.${resourceName}\` (commented out in \`.tf\` artifact)\n` +
              `- **Action:** Destroy in ${resProv.toUpperCase()} & remove from remote state\n\n` +
              `\`\`\`hcl\n${compactPlan}\n\`\`\`\n\n` +
              `Use the **Approval Gate** below to select **\`apply\`** or **\`dont apply\`**.`
          }
        ])
      } else {
        updateActiveSessionMessages((prev) => [
          ...prev,
          {
            role: 'assistant',
            provider: resProv,
            content: `**Deactivation Status for \`${category}.${resourceName}\`:** ${data.message || data.status}`
          }
        ])
      }
      await fetchTaasArtifacts(selectedFile, false, resProv)
      await fetchTaasResources(false, resProv)
    } catch (err) {
      updateActiveSessionMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          provider: resProv,
          content: `Error deactivating \`${category}.${resourceName}\`: ${err.response?.data?.detail || err.message}`
        }
      ])
    } finally {
      setLoadingResources(false)
      setRunningPlanOrApply(false)
      setTaasLoading(false)
    }
  }

  const getResourceSelectionKey = (category, item) =>
    `${category}::${item.tf_name || item.cloud_name}::${item.dataset_id || item.database_name || ''}`

  const visibleActiveEntries = Object.entries(taasResources.active || {})
    .filter(([category]) => (CATEGORY_METADATA[category]?.provider || 'gcp') === selectedCloud)
    .flatMap(([category, items]) =>
      (items || [])
        .filter(
          (item) =>
            !resourceSearch.trim() ||
            item.cloud_name?.toLowerCase().includes(resourceSearch.toLowerCase())
        )
        .map((item) => ({
          category,
          item,
          key: getResourceSelectionKey(category, item)
        }))
    )

  const selectedVisibleEntries = visibleActiveEntries.filter((entry) =>
    selectedResourceKeys.includes(entry.key)
  )
  const allVisibleSelected =
    visibleActiveEntries.length > 0 && selectedVisibleEntries.length === visibleActiveEntries.length

  const toggleResourceSelection = (key) => {
    setSelectedResourceKeys((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
    )
  }

  const handleToggleResourceSelectMode = () => {
    setResourceSelectMode((prev) => {
      if (prev) setSelectedResourceKeys([])
      return !prev
    })
  }

  const handleToggleSelectAllResources = () => {
    const visibleKeys = visibleActiveEntries.map((entry) => entry.key)
    if (visibleKeys.length === 0) return
    setSelectedResourceKeys((prev) => {
      const allSelected = visibleKeys.every((k) => prev.includes(k))
      if (allSelected) {
        return prev.filter((k) => !visibleKeys.includes(k))
      }
      return Array.from(new Set([...prev, ...visibleKeys]))
    })
  }

  const handleDeactivateSelectedResources = async () => {
    const selectedEntries = visibleActiveEntries.filter((entry) =>
      selectedResourceKeys.includes(entry.key)
    )
    if (selectedEntries.length === 0) return

    const previewNames = selectedEntries
      .slice(0, 4)
      .map((e) => `\`${e.category}.${e.item.tf_name || e.item.cloud_name}\``)
      .join(', ')
    const extraSuffix = selectedEntries.length > 4 ? `, and ${selectedEntries.length - 4} more` : ''

    const batchProv = selectedCloud
    setLoadingResources(true)
    setRunningPlanOrApply(true)
    setTaasLoading(true)
    updateActiveSessionMessages((prev) => [
      ...prev,
      {
        role: 'user',
        provider: batchProv,
        content: `Deactivate ${selectedEntries.length} selected resource(s) (${previewNames}${extraSuffix}) in 1 Terraform destroy plan`
      }
    ])

    try {
      const res = await axios.post(`${API_BASE}/api/taas/resources/deactivate-batch`, {
        provider: batchProv,
        items: selectedEntries.map(({ category, item }) => ({
          project_id: item.project_id,
          resource_category: category,
          resource_type: item.resource_type,
          resource_name: item.tf_name || item.cloud_name,
          dataset_id: item.dataset_id || item.database_name || null
        }))
      })
      const data = res.data
      if (data.status === 'AWAITING_APPROVAL') {
        const planObj = data.pending_plan || {
          plan_id: data.plan_id || data.request_id,
          request_id: data.request_id || data.plan_id,
          plan_sha256: data.plan_sha256,
          status: 'AWAITING_APPROVAL',
          is_batch: true,
          batch_count: selectedEntries.length,
          plan_summary: data.plan_summary
        }
        setPendingPlan(planObj)
        const compactPlan = formatCompactPlanOutput(data.plan_output || data.plan_summary, planObj.plan_summary)
        updateActiveSessionMessages((prev) => [
          ...prev,
          {
            role: 'assistant',
            provider: batchProv,
            content:
              `### Batch Deactivation Plan Summary (\`${(planObj.plan_id || '').slice(0, 8)}\`)\n\n` +
              `- **Resources (${selectedEntries.length}):** ${previewNames}${extraSuffix} (commented out in \`.tf\` artifacts)\n` +
              `- **Action:** Destroy in ${batchProv.toUpperCase()} & remove from remote state in 1 apply\n\n` +
              `\`\`\`hcl\n${compactPlan}\n\`\`\`\n\n` +
              `Use the **Approval Gate** below to select **\`apply\`** or **\`dont apply\`**.`
          }
        ])
        setResourceSelectMode(false)
        setSelectedResourceKeys([])
      } else {
        updateActiveSessionMessages((prev) => [
          ...prev,
          {
            role: 'assistant',
            provider: batchProv,
            content: `**Batch Deactivation Status (${selectedEntries.length} selected):** ${data.message || data.status}`
          }
        ])
      }
      await fetchTaasArtifacts(selectedFile, false, batchProv)
      await fetchTaasResources(false, batchProv)
    } catch (err) {
      updateActiveSessionMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          provider: batchProv,
          content: `Error deactivating selected resources: ${err.response?.data?.detail || err.message}`
        }
      ])
    } finally {
      setLoadingResources(false)
      setRunningPlanOrApply(false)
      setTaasLoading(false)
    }
  }

  const handleReactivateResource = async (category, resourceName) => {
    const resProv = CATEGORY_METADATA[category]?.provider || selectedCloud
    setLoadingResources(true)
    try {
      const res = await axios.post(`${API_BASE}/api/taas/resources/reactivate`, {
        resource_category: category,
        resource_name: resourceName,
        provider: resProv
      })
      updateActiveSessionMessages((prev) => [
        ...prev,
        { role: 'assistant', provider: resProv, content: `**Recreation Plan Created for \`${category}.${resourceName}\`:** ${res.data.message || res.data.status}` }
      ])
      await fetchTaasArtifacts(selectedFile, false, resProv)
      await fetchTaasResources(false, resProv)
    } finally {
      setLoadingResources(false)
    }
  }

  const handleEnterpriseChat = async (customText = null) => {
    const text = (customText ?? basicChatInput).trim()
    if (!text || basicChatLoading) return
    if (!customText) setBasicChatInput('')
    setBasicChatLoading(true)
    setEntMessages((prev) => [...prev, { role: 'user', content: text }])
    try {
      const res = await axios.post(`${API_BASE}/api/enterprise/chat`, { query: text, role: authUser.role })
      setEntMessages((prev) => [...prev, { role: 'assistant', content: res.data.response || 'Done.' }])
    } catch (err) {
      setEntMessages((prev) => [...prev, { role: 'assistant', content: `Error: ${err.message}` }])
    } finally {
      setBasicChatLoading(false)
    }
  }

  // LOGIN SCREEN
  if (!authUser) {
    return (
      <div className="login-page">
        <div className="login-container">
          <div className="login-brand">
            <div className="brand-badge"><Sparkles size={24} /></div>
            <div>
              <h1>Enterprise AI & Cloud Studio</h1>
              <p>Terraform-as-a-Service • Agentic DataOps • EnterpriseGPT</p>
              <h1>Agentic Cloud &amp; DataOps Studio</h1>
              <p>Terraform-as-a-Service • Agentic DataOps</p>
            </div>
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault()
              authenticate(usernameInput, passwordInput)
            }}
            className="login-form"
          >
            <div className="input-field">
              <label>Username</label>
              <div className="input-with-icon">
                <User size={17} />
                <input
                  type="text"
                  placeholder="dev"
                  value={usernameInput}
                  onChange={(e) => setUsernameInput(e.target.value)}
                  required
                />
              </div>
            </div>
            <div className="input-field">
              <label>Password</label>
              <div className="input-with-icon">
                <Lock size={17} />
                <input
                  type="password"
                  placeholder="Password"
                  value={passwordInput}
                  onChange={(e) => setPasswordInput(e.target.value)}
                  required
                />
              </div>
            </div>
            {loginError && <div className="login-error">{loginError}</div>}
            <button type="submit" className="primary-login-btn">Continue</button>
          </form>
          <div className="quick-role-section">
            <span className="quick-role-label">Quick Role Access</span>
            <span className="quick-role-label">Quick Access</span>
            <div className="role-cards-grid">
              <button type="button" className="role-demo-card" onClick={() => authenticate('dev', 'dev')}>
                <div className="role-card-top"><Terminal size={16} /><strong>Developer (TaaS + DataOps)</strong></div>
                <span className="role-cred">dev / dev</span>
              </button>
              <button type="button" className="role-demo-card" onClick={() => authenticate('admin', 'admin')}>
                <div className="role-card-top"><Briefcase size={16} /><strong>HR Portal (EnterpriseGPT)</strong></div>
                <span className="role-cred">admin / admin</span>
              </button>
              <button type="button" className="role-demo-card" onClick={() => authenticate('user', 'user')}>
                <div className="role-card-top"><User size={16} /><strong>Employee (EnterpriseGPT)</strong></div>
                <span className="role-cred">user / user</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    )
  }

  // ENTERPRISE GPT VIEW (HR / EMPLOYEE)
  if (authUser.role === 'hr' || authUser.role === 'employee') {
    const isEntEmpty = entMessages.length === 0 && !basicChatLoading
    return (
      <div className="platform-shell">
        <aside className="platform-sidebar">
          <button className="new-chat-btn" onClick={() => setEntMessages([])}>
            <Plus size={16} />
            <span>New Chat</span>
          </button>
          <div className="sidebar-section">
            <p className="sidebar-label">Workspace</p>
            <button className="prompt-chip-btn" onClick={() => authenticate('dev', 'dev')}>
              <Terminal size={14} /> Switch to Developer (TaaS)
            </button>
          </div>
          <div className="sidebar-footer">
            <div className="user-badge-row">
              <div className="user-avatar">{authUser.username[0].toUpperCase()}</div>
              <div className="user-meta">
                <strong>{authUser.displayName}</strong>
                <span>EnterpriseGPT</span>
              </div>
            </div>
            <button className="logout-icon-btn" onClick={() => setAuthUser(null)} title="Sign Out">
              <LogOut size={16} />
            </button>
          </div>
        </aside>
        <main className="platform-main">
          <header className="minimal-topbar">
            <span className="minimal-brand-title">EnterpriseGPT ({authUser.role.toUpperCase()})</span>
          </header>
          <div className="chat-workspace">
            {isEntEmpty ? (
              <div className="gemini-center-stage">
                <div className="gemini-hero-chips">
                  <span className="hero-chip"><Sparkles size={13} /> Role: <strong>{authUser.displayName}</strong></span>
                  <span className="hero-chip"><Database size={13} /> BigQuery + ChromaDB</span>
                </div>
                <h1 className="gemini-hero-title">
                  Hello, <span className="gemini-gradient-text">{authUser.displayName}</span>
                </h1>
                <p className="gemini-hero-subtitle">Ask about bench talent, resumes, or company HR policies.</p>
                <div className="gemini-center-composer-wrap">
                  <div className="floating-composer gemini-elevated-composer">
                    <Sparkles size={18} className="composer-lead-icon" />
                    <input
                      type="text"
                      placeholder="Message EnterpriseGPT..."
                      value={basicChatInput}
                      onChange={(e) => setBasicChatInput(e.target.value)}
                      onKeyDown={(e) => e.key === 'Enter' && handleEnterpriseChat()}
                    />
                    <button className="composer-send-btn" onClick={() => handleEnterpriseChat()}>
                      <Send size={16} />
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <>
                <div className="messages-scroll">
                  {entMessages.map((m, i) => (
                    <div key={i} className={`chat-bubble-row ${m.role}`}>
                      <div className="bubble-avatar">{m.role === 'user' ? <User size={15} /> : <Sparkles size={15} />}</div>
                      <div className="bubble-card markdown-body"><ChatMarkdown content={m.content} /></div>
                    </div>
                  ))}
                  {basicChatLoading && (
                    <div className="chat-bubble-row assistant">
                      <div className="bubble-avatar"><Sparkles size={15} /></div>
                      <div className="bubble-card typing-indicator"><ThinkingSpheres /></div>
                    </div>
                  )}
                </div>
                <div className="floating-composer-wrap">
                  <div className="floating-composer">
                    <input
                      type="text"
                      placeholder="Message EnterpriseGPT..."
                      value={basicChatInput}
                      onChange={(e) => setBasicChatInput(e.target.value)}
                      onKeyDown={(e) => e.key === 'Enter' && handleEnterpriseChat()}
                    />
                    <button className="composer-send-btn" onClick={() => handleEnterpriseChat()}>
                      <Send size={16} />
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>

        </main>
      </div>
    )
  }

  // DEVELOPER VIEW (TAAS STUDIO & AGENTIC DATAOPS)
  const activeStarterDefaults = selectedCloud === 'aws' ? AWS_DEFAULT_STARTER_FILES : DEFAULT_STARTER_FILES
  const activeFileList = selectedCloud === 'aws' ? AWS_ARTIFACT_FILE_LIST : ARTIFACT_FILE_LIST
  const activeUmbrellaCatalog = selectedCloud === 'aws' ? AWS_UMBRELLA_CATALOG : TAAS_UMBRELLA_CATALOG
  const activeCloudLabel = selectedCloud === 'aws' ? 'AWS' : 'GCP'
  const activeDefaultRegion = selectedCloud === 'aws' ? 'ap-south-1' : 'asia-south2'
  const AWS_ACCOUNT_ID = '747332453122'
  const GCP_PROJECT_ID = 'solar-dialect-264808'
  const activeAccountOrProject = selectedCloud === 'aws' ? AWS_ACCOUNT_ID : GCP_PROJECT_ID
  const activeAccountLabel = selectedCloud === 'aws' ? 'Account ID' : 'Project'
  const currentFileMeta = artifactFiles[selectedFile] || activeStarterDefaults[selectedFile] || {}
  const allExplorerFiles = activeFileList.map((f) => {
    const meta = artifactFiles[f.name] || activeStarterDefaults[f.name] || {}
    return {
      ...f,
      meta,
      isArtifact: Boolean(meta?.is_artifact)
    }
  })
  const normalizedFileFilter = fileFilter.trim().toLowerCase()
  const filteredExplorerFiles = allExplorerFiles.filter((f) => {
    if (!normalizedFileFilter) return true
    return (
      f.label.toLowerCase().includes(normalizedFileFilter) ||
      (f.desc || '').toLowerCase().includes(normalizedFileFilter)
    )
  })
  const explorerArtifacts = filteredExplorerFiles.filter((f) => f.isArtifact)
  const explorerTemplates = filteredExplorerFiles.filter((f) => !f.isArtifact)
  const longestFileChars = Math.max(12, ...allExplorerFiles.map((f) => (f.label || '').length))
  const explorerAutoWidthPx = Math.round(longestFileChars * 7 + 62)
  const archivedTotalCount = Object.values(taasResources.deactivated || {}).reduce(
    (acc, list) => acc + (list?.length || 0),
    0
  )
  const isChatEmpty = taasMessages.length === 0 && !taasLoading && !runningPlanOrApply

  const approvalGateNode =
    pendingPlan && pendingPlan.status === 'AWAITING_APPROVAL' ? (
      <div className="approval-gate-card">
        <div className="approval-header">
          <ShieldCheck size={15} className="approval-shield-icon" />
          <div className="approval-header-text">
            <strong>Approval Gate</strong>
            <span className="approval-plan-pill">
              <code>{(pendingPlan.plan_id || '').slice(0, 8)}</code>
            </span>
            <span className="approval-summary-inline">
              {pendingPlan.plan_summary || 'Review plan above before applying.'}
            </span>
          </div>
        </div>

        <div className="approval-controls">
          <div className="approval-dropdown-wrapper" ref={approvalDropdownRef}>
            <button
              type="button"
              className={`approval-dropdown-trigger ${approvalDropdownOpen ? 'open' : ''}`}
              onClick={() => !runningPlanOrApply && setApprovalDropdownOpen((prev) => !prev)}
              disabled={runningPlanOrApply}
            >
              <span className={`approval-dot ${approvalDecision === 'apply' ? 'emerald' : 'crimson'}`} />
              <span className="approval-trigger-label">
                {approvalDecision === 'apply' ? 'apply — Approve' : 'dont apply — Cancel'}
              </span>
              <ChevronDown size={14} className={`approval-chevron ${approvalDropdownOpen ? 'rotated' : ''}`} />
            </button>

            {approvalDropdownOpen && (
              <div className="approval-dropdown-menu">
                <button
                  type="button"
                  className={`approval-menu-item ${approvalDecision === 'apply' ? 'selected' : ''}`}
                  onClick={() => {
                    setApprovalDecision('apply')
                    setApprovalDropdownOpen(false)
                  }}
                >
                  <span className="approval-dot emerald" />
                  <span className="approval-opt-label"><code>apply</code> — Approve &amp; apply</span>
                  {approvalDecision === 'apply' && <Check size={13} className="approval-check" />}
                </button>

                <button
                  type="button"
                  className={`approval-menu-item ${approvalDecision === 'dont apply' ? 'selected' : ''}`}
                  onClick={() => {
                    setApprovalDecision('dont apply')
                    setApprovalDropdownOpen(false)
                  }}
                >
                  <span className="approval-dot crimson" />
                  <span className="approval-opt-label"><code>dont apply</code> — Cancel plan</span>
                  {approvalDecision === 'dont apply' && <Check size={13} className="approval-check" />}
                </button>
              </div>
            )}
          </div>

          <button
            className={`approval-confirm-btn ${approvalDecision === 'apply' ? 'approve' : 'cancel'}`}
            onClick={() => {
              setApprovalDropdownOpen(false)
              handleConfirmPlanDecision()
            }}
            disabled={runningPlanOrApply}
          >
            {runningPlanOrApply && <Loader2 className="spin" size={14} />}
            <span>{approvalDecision === 'apply' ? 'Apply' : 'Cancel'}</span>
          </button>
        </div>
      </div>
    ) : null

  return (
    <div className="platform-shell">

      {/* LEFT SIDEBAR */}
      <aside className={`platform-sidebar ${sidebarCollapsed ? 'collapsed' : ''}`}>
        {sidebarCollapsed ? (
          <div className="sidebar-slim-rail">
            <button
              type="button"
              className="sidebar-rail-btn"
              onClick={() => setSidebarCollapsed(false)}
              title="Expand sidebar"
              aria-label="Expand sidebar"
            >
              <ChevronsRight size={16} />
            </button>

            <button
              type="button"
              className="sidebar-rail-btn primary"
              onClick={handleNewChat}
              title="New chat"
              aria-label="New chat"
            >
              <Plus size={17} />
            </button>

            <button
              type="button"
              className="sidebar-rail-btn"
              onClick={() => setSidebarCollapsed(false)}
              title="Chats & History"
              aria-label="Chats & History"
            >
              <MessageSquare size={16} />
            </button>

            {selectedService === 'taas' && (
              <>
                <div className="sidebar-rail-divider" />
                {activeUmbrellaCatalog.map((group) => {
                  const GroupIcon = group.icon
                  return (
                    <button
                      key={group.id}
                      type="button"
                      className={`sidebar-rail-btn ${openUmbrella === group.id ? 'active' : ''}`}
                      onClick={() => {
                        setOpenUmbrella(group.id)
                        setSidebarCollapsed(false)
                      }}
                      title={`1-Click TaaS: ${group.label}`}
                      aria-label={group.label}
                    >
                      <GroupIcon size={16} />
                    </button>
                  )
                })}
              </>
            )}

            <div className="sidebar-rail-bottom">
              <div className="user-avatar compact" title={`${authUser.displayName} (${activeAccountOrProject})`}>
                {authUser.username?.[0]?.toUpperCase() || 'D'}
              </div>
              <button
                type="button"
                className="sidebar-rail-btn danger"
                onClick={() => setAuthUser(null)}
                title="Switch Role / Sign Out"
                aria-label="Sign Out"
              >
                <LogOut size={15} />
              </button>
            </div>
          </div>
        ) : (
          <>
            <div className="sidebar-top-row">
              <button className="new-chat-btn" onClick={handleNewChat}>
                <Plus size={17} />
                <span>New chat</span>
              </button>
              <button
                type="button"
                className="sidebar-collapse-btn"
                onClick={() => setSidebarCollapsed(true)}
                title="Collapse sidebar"
                aria-label="Collapse sidebar"
              >
                <ChevronsLeft size={16} />
              </button>
            </div>

            <div className="sidebar-section history-section">
              <p className="sidebar-label">Chats &amp; History</p>
              <div className="chat-history-list">
                {serviceSessions.map((session) => (
                  <div
                    key={session.id}
                    className={`history-item ${session.id === activeSessionId ? 'active' : ''}`}
                    onClick={() => {
                      const svc = session.service || selectedService
                      setActiveSessionByService((prev) => ({ ...prev, [svc]: session.id }))
                      setSelectedService(svc)
                    }}
                  >
                    <MessageSquare size={14} className="history-icon" />
                    <div className="history-text">
                      <span className="history-title">{session.title}</span>
                      <span className="history-meta">{session.createdAt}</span>
                    </div>
                    {(selectedService === 'dataops' || serviceSessions.length > 1) && (
                      <button
                        className="history-delete-btn"
                        onClick={(e) => handleDeleteChatSession(e, session.id)}
                        title="Delete chat"
                      >
                        <Trash2 size={12} />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>

            {selectedService === 'taas' && (
              <div className="sidebar-section">
                <p className="sidebar-label">1-Click TaaS ({activeCloudLabel})</p>
                <div className="umbrella-catalog-list">
                  {activeUmbrellaCatalog.map((group) => {
                    const GroupIcon = group.icon
                    const isOpen = openUmbrella === group.id
                    return (
                      <div key={group.id} className={`umbrella-group ${isOpen ? 'open' : ''}`}>
                        <button
                          type="button"
                          className="umbrella-header-btn"
                          onClick={() => setOpenUmbrella((prev) => (prev === group.id ? '' : group.id))}
                        >
                          <span className="umbrella-title-left">
                            <GroupIcon size={14} className="umbrella-icon" />
                            <span>{group.label}</span>
                          </span>
                          <ChevronRight size={14} className={`umbrella-chevron ${isOpen ? 'rotated' : ''}`} />
                        </button>
                        {isOpen && (
                          <div className="umbrella-children">
                            {group.items.map((item) => (
                              <button
                                key={item.id}
                                type="button"
                                className="umbrella-item-btn"
                                onClick={() => handleOpenResourcePrompt(item)}
                              >
                                <span className="umbrella-item-dot" />
                                <span>{item.label}</span>
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    )
                  })}
                </div>
              </div>
            )}

            <div className="sidebar-footer">
              <div className="user-badge-row">
                <div className="user-avatar">{authUser.username?.[0]?.toUpperCase() || 'D'}</div>
                <div className="user-meta">
                  <strong>{authUser.displayName}</strong>
                  <span>{activeAccountOrProject}</span>
                </div>
              </div>
              <button className="logout-icon-btn" onClick={() => setAuthUser(null)} title="Switch Role / Sign Out">
                <LogOut size={16} />
              </button>
            </div>
          </>
        )}
      </aside>

      {/* MAIN WORKSPACE */}
      <main className="platform-main">
        <header className="minimal-topbar">
          <div className="topbar-left-spacer" />
          <div className="custom-dropdown-container" ref={dropdownRef}>
            <button
              type="button"
              className={`custom-dropdown-trigger ${dropdownOpen ? 'open' : ''}`}
              onClick={() => setDropdownOpen((prev) => !prev)}
            >
              <span className="trigger-icon-badge">
                {selectedService === 'taas' ? <Cloud size={15} /> : <Activity size={15} />}
              </span>
              <span>
                {selectedService === 'taas'
                  ? 'Terraform-as-a-Service (TaaS Studio)'
                  : 'Agentic DataOps (ServiceNow Analytics)'}
              </span>
              <ChevronDown size={15} className={`dropdown-chevron-icon ${dropdownOpen ? 'rotated' : ''}`} />
            </button>

            {dropdownOpen && (
              <div className="custom-dropdown-menu">
                <button
                  type="button"
                  className={`custom-dropdown-option ${selectedService === 'taas' ? 'selected' : ''}`}
                  onClick={() => handleSelectService('taas')}
                >
                  <div className="opt-icon taas"><Cloud size={18} /></div>
                  <div className="opt-text">
                    <strong>Terraform-as-a-Service</strong>
                    <span>Code, Active Resources &amp; Multi-Cloud Provisioning</span>
                  </div>
                  {selectedService === 'taas' && <Check size={16} className="opt-check" />}
                </button>
                <button
                  type="button"
                  className={`custom-dropdown-option ${selectedService === 'dataops' ? 'selected' : ''}`}
                  onClick={() => handleSelectService('dataops')}
                >
                  <div className="opt-icon dataops"><Activity size={18} /></div>
                  <div className="opt-text">
                    <strong>Agentic DataOps</strong>
                    <span>ServiceNow Incident &amp; MTTR Analytics</span>
                  </div>
                  {selectedService === 'dataops' && <Check size={16} className="opt-check" />}
                </button>
              </div>
            )}
          </div>

          <div className="topbar-right-controls">
            {selectedService === 'taas' && (
              <div className="cloud-provider-switcher" role="group" aria-label="Target Cloud Provider">
                <button
                  type="button"
                  className={`cloud-switch-btn ${selectedCloud === 'gcp' ? 'active' : ''}`}
                  onClick={() => handleSelectCloudProvider('gcp')}
                >
                  <GcpLogoIcon size={15} />
                  <span>GCP</span>
                </button>
                <button
                  type="button"
                  className={`cloud-switch-btn ${selectedCloud === 'aws' ? 'active aws' : ''}`}
                  onClick={() => handleSelectCloudProvider('aws')}
                >
                  <AwsLogoIcon size={16} />
                  <span>AWS</span>
                </button>
              </div>
            )}
          </div>
        </header>

        {selectedService === 'taas' ? (
          <div
            ref={workspaceContainerRef}
            className={`taas-workspace-container ${panelCollapsed ? 'panel-collapsed' : ''} ${codeMaximized && !panelCollapsed ? 'code-maximized' : ''} ${isDraggingPanel ? 'is-resizing' : ''}`}
          >
            {/* LEFT PANE: Chat starts in the middle like Gemini when empty */}
            <section className="taas-chat-column">
              {isChatEmpty ? (
                <div className="gemini-center-stage">
                  <div className="gemini-hero-chips">
                    <span className="hero-chip"><Sparkles size={13} /> Cloud: <strong>{activeCloudLabel}</strong></span>
                    <span className="hero-chip"><Layers size={13} /> {activeAccountLabel}: <strong>{activeAccountOrProject}</strong></span>
                    <span className="hero-chip"><Cloud size={13} /> Region: <strong>{activeDefaultRegion}</strong></span>
                  </div>

                  <h1 className="gemini-hero-title">
                    What infrastructure <span className="gemini-gradient-text">shall we build?</span>
                  </h1>
                  <p className="gemini-hero-subtitle">
                    Ask in chat or customize HCL in the sidecar panel, then click <strong>Plan</strong>.
                  </p>

                  <div className="gemini-center-composer-wrap">
                    <div className="floating-composer gemini-elevated-composer">
                      <span className={`composer-cloud-chip ${selectedCloud}`} title={`Target Cloud: ${activeCloudLabel}`}>
                        {selectedCloud === 'aws' ? <AwsLogoIcon size={14} /> : <GcpLogoIcon size={13} />}
                        <span>{selectedCloud.toUpperCase()}</span>
                      </span>
                      <input
                        type="text"
                        placeholder={`Ask TaaS to create or customize ${activeCloudLabel} infrastructure...`}
                        value={taasInput}
                        onChange={(e) => setTaasInput(e.target.value)}
                        onKeyDown={(e) => e.key === 'Enter' && handleChatSend()}
                        disabled={taasLoading || runningPlanOrApply}
                      />
                      <button
                        className="composer-send-btn"
                        onClick={() => handleChatSend()}
                        disabled={taasLoading || runningPlanOrApply || !taasInput.trim()}
                      >
                        <Send size={16} />
                      </button>
                    </div>
                  </div>

                  {selectedCloud === 'aws' ? (
                    <div className="gemini-quick-cards">
                      <button
                        type="button"
                        className="gemini-quick-card"
                        onClick={() => handleOpenResourcePrompt(AWS_UMBRELLA_CATALOG[0].items[0])}
                      >
                        <div className="qcard-icon indigo"><Database size={16} /></div>
                        <div className="qcard-body">
                          <strong>Glue Database</strong>
                          <span>Glue catalog database</span>
                        </div>
                      </button>
                      <button
                        type="button"
                        className="gemini-quick-card"
                        onClick={() => handleOpenResourcePrompt(AWS_UMBRELLA_CATALOG[1].items[0])}
                      >
                        <div className="qcard-icon cyan"><HardDrive size={16} /></div>
                        <div className="qcard-body">
                          <strong>S3 Bucket</strong>
                          <span>Amazon S3 storage</span>
                        </div>
                      </button>
                      <button
                        type="button"
                        className="gemini-quick-card"
                        onClick={() => handleOpenResourcePrompt(AWS_UMBRELLA_CATALOG[2].items[0])}
                      >
                        <div className="qcard-icon blue"><Cpu size={16} /></div>
                        <div className="qcard-body">
                          <strong>EC2 Instance</strong>
                          <span>AL2023 • t3.micro</span>
                        </div>
                      </button>
                      <button
                        type="button"
                        className="gemini-quick-card"
                        onClick={() => handleOpenResourcePrompt(AWS_UMBRELLA_CATALOG[3].items[0])}
                      >
                        <div className="qcard-icon violet"><Server size={16} /></div>
                        <div className="qcard-body">
                          <strong>SNS Topic</strong>
                          <span>Pub/Sub messaging</span>
                        </div>
                      </button>
                    </div>
                  ) : (
                    <div className="gemini-quick-cards">
                      <button
                        type="button"
                        className="gemini-quick-card"
                        onClick={() => handleOpenResourcePrompt(TAAS_UMBRELLA_CATALOG[0].items[0])}
                      >
                        <div className="qcard-icon indigo"><Database size={16} /></div>
                        <div className="qcard-body">
                          <strong>BigQuery Dataset</strong>
                          <span>Analytics dataset</span>
                        </div>
                      </button>
                      <button
                        type="button"
                        className="gemini-quick-card"
                        onClick={() => handleOpenResourcePrompt(TAAS_UMBRELLA_CATALOG[0].items[1])}
                      >
                        <div className="qcard-icon blue"><Database size={16} /></div>
                        <div className="qcard-body">
                          <strong>BigQuery Table</strong>
                          <span>Table in dataset</span>
                        </div>
                      </button>
                      <button
                        type="button"
                        className="gemini-quick-card"
                        onClick={() => handleOpenResourcePrompt(TAAS_UMBRELLA_CATALOG[1].items[0])}
                      >
                        <div className="qcard-icon cyan"><HardDrive size={16} /></div>
                        <div className="qcard-body">
                          <strong>Storage Bucket</strong>
                          <span>GCS storage bucket</span>
                        </div>
                      </button>
                      <button
                        type="button"
                        className="gemini-quick-card"
                        onClick={() => handleOpenResourcePrompt(TAAS_UMBRELLA_CATALOG[4].items[0])}
                      >
                        <div className="qcard-icon violet"><Server size={16} /></div>
                        <div className="qcard-body">
                          <strong>Pub/Sub Topic</strong>
                          <span>Event streaming topic</span>
                        </div>
                      </button>
                    </div>
                  )}
                </div>
              ) : (
                <>
                  <div className="messages-scroll">
                    {taasMessages.map((msg, idx) => {
                      const msgProv = msg.provider === 'aws' ? 'aws' : msg.provider === 'gcp' ? 'gcp' : null
                      let prevProv = null
                      for (let p = idx - 1; p >= 0; p--) {
                        const candidate = taasMessages[p]?.provider
                        if (candidate === 'aws' || candidate === 'gcp') {
                          prevProv = candidate
                          break
                        }
                      }
                      const showCloudDivider = Boolean(msgProv && msgProv !== prevProv)
                      return (
                        <div key={idx} className="chat-turn-group">
                          {showCloudDivider && (
                            <div className="cloud-section-divider" role="separator" aria-label={`Cloud context: ${msgProv.toUpperCase()}`}>
                              <span className={`cloud-section-pill ${msgProv}`}>
                                {msgProv === 'aws' ? <AwsLogoIcon size={14} /> : <GcpLogoIcon size={13} />}
                                <span>{msgProv.toUpperCase()}</span>
                              </span>
                            </div>
                          )}
                          <div className={`chat-bubble-row ${msg.role} ${msg.role === 'assistant' && msgProv ? `cloud-${msgProv}` : ''}`}>
                            <div className="bubble-avatar">
                              {msg.role === 'user' ? <User size={15} /> : <Sparkles size={15} />}
                            </div>
                            <div className="bubble-card markdown-body">
                              <ChatMarkdown content={msg.content} />
                            </div>
                          </div>
                        </div>
                      )
                    })}
                    {(taasLoading || runningPlanOrApply) && (() => {
                      let lastKnownProv = null
                      for (let p = taasMessages.length - 1; p >= 0; p--) {
                        const candidate = taasMessages[p]?.provider
                        if (candidate === 'aws' || candidate === 'gcp') {
                          lastKnownProv = candidate
                          break
                        }
                      }
                      const showPendingDivider = selectedCloud !== lastKnownProv
                      return (
                        <div className="chat-turn-group">
                          {showPendingDivider && (
                            <div className="cloud-section-divider" role="separator" aria-label={`Cloud context: ${selectedCloud.toUpperCase()}`}>
                              <span className={`cloud-section-pill ${selectedCloud}`}>
                                {selectedCloud === 'aws' ? <AwsLogoIcon size={14} /> : <GcpLogoIcon size={13} />}
                                <span>{selectedCloud.toUpperCase()}</span>
                              </span>
                            </div>
                          )}
                          <div className={`chat-bubble-row assistant cloud-${selectedCloud}`}>
                            <div className="bubble-avatar">
                              <Sparkles size={15} />
                            </div>
                            <div className="bubble-card typing-indicator">
                              <ThinkingSpheres />
                            </div>
                          </div>
                        </div>
                      )
                    })()}
                    <div ref={taasChatEndRef} />
                  </div>

                  {approvalGateNode}

                  <div className="floating-composer-wrap">
                    <div className="floating-composer">
                      <span className={`composer-cloud-chip ${selectedCloud}`} title={`Target Cloud: ${activeCloudLabel}`}>
                        {selectedCloud === 'aws' ? <AwsLogoIcon size={14} /> : <GcpLogoIcon size={13} />}
                        <span>{selectedCloud.toUpperCase()}</span>
                      </span>
                      <input
                        type="text"
                        placeholder={`Ask TaaS to create or customize ${activeCloudLabel} infrastructure...`}
                        value={taasInput}
                        onChange={(e) => setTaasInput(e.target.value)}
                        onKeyDown={(e) => e.key === 'Enter' && handleChatSend()}
                        disabled={taasLoading || runningPlanOrApply}
                      />
                      <button
                        className="composer-send-btn"
                        onClick={() => handleChatSend()}
                        disabled={taasLoading || runningPlanOrApply || !taasInput.trim()}
                      >
                        <Send size={16} />
                      </button>
                    </div>
                  </div>
                </>
              )}
            </section>

            {/* CURSOR DRAG SPLITTER */}
            {
              !panelCollapsed && (
                <div
                  className={`antigravity-resize-splitter ${isDraggingPanel ? 'dragging' : ''}`}
                  onMouseDown={(e) => {
                    e.preventDefault()
                    setIsDraggingPanel(true)
                  }}
                  onDoubleClick={() => setPanelWidthPct(54)}
                  title="Drag to resize panel"
                >
                  <div className="splitter-grip-bar" />
                </div>
              )
            }

            {/* RIGHT PANE: Code, Active Resources + State Badge */}
            <section
              className={`antigravity-side-panel ${panelCollapsed ? 'size-collapsed' : 'size-custom'} ${isDraggingPanel ? 'is-dragging' : ''}`}
              style={!panelCollapsed ? { width: `${panelWidthPct}%` } : undefined}
            >
              {panelCollapsed ? (
                <div className="collapsed-sidecar-rail">
                  <button className="rail-icon-btn" onClick={() => setPanelCollapsed(false)} title="Expand Panel">
                    <PanelRightOpen size={17} />
                  </button>
                  <button
                    className={`rail-icon-btn ${taasRightTab === 'editor' ? 'active' : ''}`}
                    onClick={() => { setTaasRightTab('editor'); setPanelCollapsed(false) }}
                    title="Code"
                  >
                    <Code2 size={17} />
                  </button>
                  <button
                    className={`rail-icon-btn ${taasRightTab === 'resources' ? 'active' : ''}`}
                    onClick={() => { setTaasRightTab('resources'); setPanelCollapsed(false); fetchTaasResources() }}
                    title="Active Resources"
                  >
                    <Layers size={17} />
                  </button>
                </div>
              ) : (
                <div className="floating-workbench-card">
                  <div className="workbench-header-bar">
                    <div className="workbench-subtabs">
                      <button
                        className={`subtab-btn ${taasRightTab === 'editor' ? 'active' : ''}`}
                        onClick={() => setTaasRightTab('editor')}
                      >
                        <Code2 size={15} />
                        <span>Code</span>
                      </button>
                      <button
                        className={`subtab-btn ${taasRightTab === 'resources' ? 'active' : ''}`}
                        onClick={() => {
                          setTaasRightTab('resources')
                          fetchTaasResources()
                        }}
                      >
                        <Layers size={15} />
                        <span>Active Resources ({taasResources.active_count || 0})</span>
                      </button>
                    </div>

                    {/* State File Path Badge + Maximize + Minimize Controls on Right Panel */}
                    <div className="panel-window-controls">
                      <div className="workbench-state-pill" title="Authoritative GCS Remote State">
                        <span className="state-dot" />
                        <span>State: <code>taas/solar-dialect-264808/{selectedCloud}</code></span>
                      </div>
                      <button
                        type="button"
                        className={`win-ctrl-btn ${codeMaximized ? 'active' : ''}`}
                        onClick={() => setCodeMaximized((v) => !v)}
                        title={codeMaximized ? 'Restore split view' : 'Maximize panel'}
                        aria-label={codeMaximized ? 'Restore split view' : 'Maximize panel'}
                      >
                        {codeMaximized ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
                      </button>
                      <button
                        type="button"
                        className="win-ctrl-btn"
                        onClick={() => {
                          setCodeMaximized(false)
                          setPanelCollapsed(true)
                        }}
                        title="Minimize Panel"
                        aria-label="Minimize Panel"
                      >
                        <PanelRightClose size={15} />
                      </button>
                    </div>
                  </div>

                  {taasRightTab === 'editor' && (
                    <div className="editor-pane">
                      <div className="editor-toolbar">
                        <div className="editor-toolbar-left">
                          <span className={`source-badge ${currentFileMeta.is_artifact ? 'artifact' : 'starter'}`}>
                            {currentFileMeta.is_artifact ? 'Artifact' : 'Template'}
                          </span>
                          <code
                            className="editor-path-code"
                            title={currentFileMeta.source_path || `terraform_starters/${selectedFile}`}
                          >
                            {currentFileMeta.source_path || `terraform_starters/${selectedFile}`}
                          </code>
                          {editorDirty && <span className="unsaved-pill">● Unsaved</span>}
                        </div>

                        <div className="editor-actions">
                          <button
                            type="button"
                            className="tool-icon-btn"
                            onClick={() => handleSyncTerraformState(selectedFile)}
                            disabled={loadingResources}
                            title="Sync local HCL files with remote GCS Terraform state"
                            aria-label="Sync Terraform state"
                          >
                            <RefreshCw className={loadingResources ? 'spin' : ''} size={14} />
                          </button>
                          <button
                            type="button"
                            className={`tool-icon-btn ${copiedCode ? 'copied' : ''}`}
                            onClick={handleCopyEditorCode}
                            title="Copy file code"
                            aria-label="Copy code"
                          >
                            {copiedCode ? <Check size={14} /> : <Copy size={14} />}
                          </button>
                          <button
                            type="button"
                            className={`tool-btn secondary mode-toggle-btn ${isEditingCode ? 'active' : ''}`}
                            onClick={handleToggleEditCode}
                            title={isEditingCode ? 'Switch to Viewer mode (clean / wrapping)' : 'Edit HCL code'}
                          >
                            {isEditingCode ? <Eye size={13} /> : <Pencil size={13} />}
                            <span>{isEditingCode ? 'View' : 'Edit'}</span>
                          </button>
                          <button
                            type="button"
                            className={`tool-btn primary ${editorDirty ? 'is-dirty' : ''}`}
                            onClick={handleSaveArtifactCode}
                            disabled={savingFile}
                            title="Save edits to artifacts (Ctrl+S)"
                          >
                            {savingFile ? <Loader2 className="spin" size={13} /> : <Save size={13} />}
                            <span>Save</span>
                          </button>
                          <button
                            type="button"
                            className="tool-btn plan-btn"
                            onClick={handleRunTerraformPlan}
                            disabled={runningPlanOrApply}
                            title="Run Terraform Plan"
                          >
                            {runningPlanOrApply ? <Loader2 className="spin" size={13} /> : <Play size={13} />}
                            <span>Plan</span>
                          </button>
                        </div>
                      </div>

                      {editorStatusMsg && <div className="editor-status-banner">{editorStatusMsg}</div>}

                      <div className="editor-workbench-body">
                        <aside
                          className="code-file-explorer"
                          style={{ width: 'max-content', minWidth: `${explorerAutoWidthPx}px` }}
                        >
                          <div className="explorer-controls">
                            <div className="explorer-search-box">
                              <Search size={13} className="explorer-search-icon" />
                              <input
                                type="text"
                                size={1}
                                placeholder="Filter files..."
                                value={fileFilter}
                                onChange={(e) => setFileFilter(e.target.value)}
                              />
                              {fileFilter && (
                                <button
                                  type="button"
                                  className="explorer-clear-btn"
                                  onClick={() => setFileFilter('')}
                                  aria-label="Clear filter"
                                >
                                  <X size={12} />
                                </button>
                              )}
                            </div>
                          </div>

                          <div className="explorer-list-scroll">
                            {explorerArtifacts.length > 0 && (
                              <div className="explorer-section">
                                <div className="explorer-section-header">
                                  <span>ACTIVE ({explorerArtifacts.length})</span>
                                </div>
                                {explorerArtifacts.map((f) => (
                                  <button
                                    key={f.name}
                                    type="button"
                                    className={`explorer-file-row ${selectedFile === f.name ? 'selected' : ''}`}
                                    onClick={() => handleSelectArtifactFile(f.name)}
                                    title={`${f.label} — ${f.desc || 'Active Artifact'}`}
                                  >
                                    <span className="status-dot artifact" />
                                    <FileCode size={13} className="explorer-file-icon" />
                                    <span className="explorer-file-name">{f.label}</span>
                                  </button>
                                ))}
                              </div>
                            )}

                            {explorerTemplates.length > 0 && (
                              <div className="explorer-section">
                                <div className="explorer-section-header">
                                  <span>TEMPLATES ({explorerTemplates.length})</span>
                                </div>
                                {explorerTemplates.map((f) => (
                                  <button
                                    key={f.name}
                                    type="button"
                                    className={`explorer-file-row ${selectedFile === f.name ? 'selected' : ''}`}
                                    onClick={() => handleSelectArtifactFile(f.name)}
                                    title={`${f.label} — ${f.desc || 'Starter Template'}`}
                                  >
                                    <span className="status-dot template" />
                                    <FileCode size={13} className="explorer-file-icon" />
                                    <span className="explorer-file-name">{f.label}</span>
                                  </button>
                                ))}
                              </div>
                            )}

                            {explorerArtifacts.length === 0 && explorerTemplates.length === 0 && (
                              <div className="explorer-empty">No matching files.</div>
                            )}
                          </div>
                        </aside>

                        <div className="editor-code-pane">
                          {isEditingCode ? (
                            <div className="hcl-edit-scroll">
                              <div className="hcl-edit-grid">
                                <div className="hcl-edit-backdrop" aria-hidden="true">
                                  {(editorContent || '').split('\n').map((lineText, idx) => (
                                    <div key={idx} className="hcl-edit-row">
                                      <span className="hcl-line-num">{idx + 1}</span>
                                      <span className="hcl-edit-line-text">{renderHclHighlightTokens(lineText)}</span>
                                    </div>
                                  ))}
                                </div>
                                <textarea
                                  ref={codeTextareaRef}
                                  className="hcl-code-textarea overlay"
                                  wrap="soft"
                                  value={editorContent}
                                  onKeyDown={handleEditorKeyDown}
                                  onChange={(e) => {
                                    setEditorContent(e.target.value)
                                    setEditorDirty(true)
                                  }}
                                  spellCheck={false}
                                />
                              </div>
                            </div>
                          ) : (
                            <div className="hcl-code-viewer">
                              {(editorContent || '').split('\n').map((lineText, idx) => (
                                <div key={idx} className="hcl-viewer-row">
                                  <span className="hcl-line-num" aria-hidden="true">{idx + 1}</span>
                                  <span className="hcl-line-content">{renderHclLineTokens(lineText)}</span>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  )}

                  {taasRightTab === 'resources' && (
                    <div className="resources-pane">
                      <div className="resources-hero-banner">
                        <div className="hero-left">
                          <div className="hero-icon-circle"><ShieldCheck size={20} /></div>
                          <div>
                            <h4>Cloud Infrastructure Inventory ({activeCloudLabel})</h4>
                            <p>Authoritative GCS State: <code>taas/solar-dialect-264808/{selectedCloud}</code></p>
                          </div>
                        </div>
                        <button className="tool-btn secondary" onClick={() => handleSyncTerraformState(selectedFile)} disabled={loadingResources}>
                          <RefreshCw className={loadingResources ? 'spin' : ''} size={13} /> Sync State
                        </button>
                      </div>

                      <div className="resources-summary-grid">
                        <div className="res-metric-card">
                          <div className="metric-icon active-bg"><CheckCircle2 size={17} /></div>
                          <div className="metric-info">
                            <strong>{taasResources.active_count || 0} Resources</strong>
                            <span>Active in {activeCloudLabel}</span>
                          </div>
                        </div>
                        <div className="res-metric-card">
                          <div className="metric-icon project-bg"><Layers size={17} /></div>
                          <div className="metric-info">
                            <strong>{activeAccountOrProject}</strong>
                            <span>{selectedCloud === 'aws' ? 'AWS Account ID' : 'GCP Project'}</span>
                          </div>
                        </div>
                        <div className="res-metric-card">
                          <div className="metric-icon state-bg"><Cloud size={17} /></div>
                          <div className="metric-info">
                            <strong>{activeDefaultRegion}</strong>
                            <span>{activeCloudLabel} Primary Region</span>
                          </div>
                        </div>
                      </div>

                      <div className="resources-filter-bar">
                        <div className="filter-pills-group">
                          <span className="filter-pill-btn active">Active ({taasResources.active_count || 0})</span>
                        </div>
                        <button
                          type="button"
                          className={`resource-select-toggle-btn ${resourceSelectMode ? 'active' : ''}`}
                          onClick={handleToggleResourceSelectMode}
                          disabled={(!resourceSelectMode && visibleActiveEntries.length === 0) || loadingResources || runningPlanOrApply}
                          title={resourceSelectMode ? 'Exit selection mode' : 'Select multiple resources to delete'}
                        >
                          {resourceSelectMode ? 'Cancel' : 'Select'}
                        </button>
                        <div className="resource-search-input">
                          <Search size={13} />
                          <input
                            type="text"
                            placeholder="Filter active resources..."
                            value={resourceSearch}
                            onChange={(e) => setResourceSearch(e.target.value)}
                          />
                        </div>
                      </div>

                      {resourceSelectMode && (
                        <div className="resources-bulk-bar">
                          <div className="bulk-bar-left">
                            <button
                              type="button"
                              className="bulk-select-all-btn"
                              onClick={handleToggleSelectAllResources}
                              disabled={visibleActiveEntries.length === 0 || loadingResources || runningPlanOrApply}
                            >
                              {allVisibleSelected ? 'Deselect All' : `Select All (${visibleActiveEntries.length})`}
                            </button>
                            <span className="bulk-selected-count">
                              {selectedVisibleEntries.length} selected
                            </span>
                          </div>
                          <button
                            type="button"
                            className="bulk-delete-btn"
                            onClick={handleDeactivateSelectedResources}
                            disabled={selectedVisibleEntries.length === 0 || loadingResources || runningPlanOrApply}
                            title="Delete all selected resources in one Terraform plan"
                          >
                            <Trash2 size={13} />
                            <span>Delete</span>
                          </button>
                        </div>
                      )}

                      <div className="resource-groups-scroll">
                        {Object.entries(taasResources.active || {})
                          .filter(([category]) => {
                            const catProv = CATEGORY_METADATA[category]?.provider || 'gcp'
                            return catProv === selectedCloud
                          })
                          .sort(([, aItems], [, bItems]) => (bItems?.length || 0) - (aItems?.length || 0))
                          .map(([category, items]) => {
                            const meta = CATEGORY_METADATA[category] || { label: category.toUpperCase(), file: `${category}.tf`, icon: Cloud }
                            const IconComp = meta.icon
                            const filteredItems = (items || []).filter((item) =>
                              !resourceSearch.trim() || item.cloud_name?.toLowerCase().includes(resourceSearch.toLowerCase())
                            )
                            return (
                              <div key={category} className="resource-category-card">
                                <div className="cat-header">
                                  <div className="cat-title-wrap">
                                    <span className="cat-service-badge"><IconComp size={15} /></span>
                                    <strong>{meta.label}</strong>
                                  </div>
                                  <span className={`count-badge ${filteredItems.length === 0 ? 'zero' : ''}`}>{filteredItems.length} active</span>
                                </div>
                                {filteredItems.length === 0 ? (
                                  <p className="empty-text">No active resources deployed in <code>{meta.file}</code></p>
                                ) : (
                                  <div className="resource-list">
                                    {filteredItems.map((item, i) => {
                                      const itemKey = getResourceSelectionKey(category, item)
                                      const isSelected = resourceSelectMode && selectedResourceKeys.includes(itemKey)
                                      return (
                                        <div
                                          key={itemKey || i}
                                          className={`resource-row-item ${resourceSelectMode ? 'selectable' : ''} ${isSelected ? 'selected' : ''}`}
                                          onClick={resourceSelectMode ? () => toggleResourceSelection(itemKey) : undefined}
                                          role={resourceSelectMode ? 'checkbox' : undefined}
                                          aria-checked={resourceSelectMode ? isSelected : undefined}
                                        >
                                          <div className="res-item-row-lead">
                                            {resourceSelectMode && (
                                              <span className={`res-select-checkbox ${isSelected ? 'checked' : ''}`}>
                                                {isSelected && <Check size={11} />}
                                              </span>
                                            )}
                                            <div className="res-item-left">
                                              <div className="res-top-line">
                                                <span className="live-status-dot" />
                                                <span className="res-cloud-title">{item.cloud_name}</span>
                                                <code className="res-tf-chip">{meta.file}</code>
                                              </div>
                                              <span className="res-meta-line">
                                                {activeAccountLabel}: <strong>{selectedCloud === 'aws' ? AWS_ACCOUNT_ID : (item.project_id || GCP_PROJECT_ID)}</strong>
                                              </span>
                                            </div>
                                          </div>
                                          {!resourceSelectMode && (
                                            <button
                                              type="button"
                                              className="deactivate-btn"
                                              onClick={() =>
                                                handleDeactivateResource(
                                                  category,
                                                  item.tf_name,
                                                  item.dataset_id || item.database_name || null
                                                )
                                              }
                                              disabled={loadingResources || runningPlanOrApply}
                                              title="Deactivate resource"
                                              aria-label="Deactivate resource"
                                            >
                                              <Trash2 size={14} />
                                            </button>
                                          )}
                                        </div>
                                      )
                                    })}
                                  </div>
                                )}
                              </div>
                            )
                          })}
                      </div>
                    </div>
                  )
                  }
                </div>
              )}
            </section>
          </div>
        ) : (
          <div key={activeSessionId} className="chat-workspace dataops-chat-workspace">
            {isChatEmpty ? (
              <div className="gemini-center-stage">
                <div className="gemini-hero-chips">
                  <span className="hero-chip"><Activity size={13} /> Dataset: <strong>servicenow_itsm.incidents</strong></span>
                  <span className="hero-chip"><Database size={13} /> Project: <strong>solar-dialect-264808</strong></span>
                </div>
                <h1 className="gemini-hero-title">
                  What operational insights <span className="gemini-gradient-text">do you need?</span>
                </h1>
                <p className="gemini-hero-subtitle">Analyze ServiceNow incidents, MTTR trends, and P1/P2 backlog on BigQuery.</p>
                <div className="gemini-center-composer-wrap">
                  <div className="floating-composer gemini-elevated-composer">
                    <Activity size={18} className="composer-lead-icon" />
                    <input
                      type="text"
                      placeholder="Ask Agentic DataOps about ServiceNow incidents, MTTR, or backlog aging..."
                      value={taasInput}
                      onChange={(e) => setTaasInput(e.target.value)}
                      onKeyDown={(e) => e.key === 'Enter' && handleChatSend()}
                    />
                    <button className="composer-send-btn" onClick={() => handleChatSend()} disabled={!taasInput.trim()}>
                      <Send size={16} />
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <>
                <div className="messages-scroll">
                  {taasMessages.map((m, i) => {
                    const showChartOptions =
                      m.role === 'assistant' &&
                      !m.chart &&
                      i === taasMessages.length - 1 &&
                      !taasLoading &&
                      canShowChartOptions(m.content)
                    return (
                      <div key={`${activeSessionId}-${i}`} className={`chat-bubble-row ${m.role}`}>
                        <div className="bubble-avatar">{m.role === 'user' ? <User size={15} /> : <Activity size={15} />}</div>
                        <div className="bubble-card markdown-body">
                          <ChatMarkdown content={m.content} />
                          {m.chart && <DataOpsChartCard chart={m.chart} />}
                          {showChartOptions && (
                            <div className="chart-confirm-bar">
                              <span className="chart-options-label">Visualize:</span>
                              {[
                                { id: 'bar', label: 'Bar Chart', icon: <BarChart3 size={13} /> },
                                { id: 'stacked_bar', label: 'Stacked Bar', icon: <Layers size={13} /> },
                                { id: 'line', label: 'Line Chart', icon: <TrendingUp size={13} /> },
                                { id: 'pie', label: 'Pie Chart', icon: <PieChart size={13} /> },
                              ].map((opt) => (
                                <button
                                  key={opt.id}
                                  type="button"
                                  className="chart-confirm-pill"
                                  onClick={() => handleChatSend(`Create a ${opt.label.toLowerCase()} for this data.`)}
                                >
                                  {opt.icon}
                                  <span>{opt.label}</span>
                                </button>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>
                    )
                  })}
                  {taasLoading && (
                    <div className="chat-bubble-row assistant">
                      <div className="bubble-avatar"><Activity size={15} /></div>
                      <div className="bubble-card typing-indicator"><ThinkingSpheres /></div>
                    </div>
                  )}
                  <div ref={taasChatEndRef} />
                </div>
                <div className="floating-composer-wrap">
                  <div className="floating-composer">
                    <input
                      type="text"
                      placeholder="Ask Agentic DataOps about ServiceNow incidents, MTTR, or backlog aging..."
                      value={taasInput}
                      onChange={(e) => setTaasInput(e.target.value)}
                      onKeyDown={(e) => e.key === 'Enter' && handleChatSend()}
                    />
                    <button className="composer-send-btn" onClick={() => handleChatSend()}>
                      <Send size={16} />
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>
        )}
      </main>
    </div>
  )
}
