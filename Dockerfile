FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PORT=8000 \
    TF_PLUGIN_CACHE_DIR=/opt/tf-plugin-cache

WORKDIR /app

# Install system dependencies + Terraform 1.9.8 (matching setup.sh)
RUN apt-get update && apt-get install -y --no-install-recommends \
        curl \
        unzip \
        ca-certificates \
        git \
    && curl -sLo /tmp/terraform.zip "https://releases.hashicorp.com/terraform/1.9.8/terraform_1.9.8_linux_amd64.zip" \
    && unzip -q /tmp/terraform.zip -d /usr/local/bin \
    && chmod +x /usr/local/bin/terraform \
    && rm -rf /tmp/terraform.zip /var/lib/apt/lists/*

COPY requirements.txt ./
RUN pip install --no-cache-dir --upgrade pip \
    && pip install --no-cache-dir -r requirements.txt

# Copy backend packages and Terraform starter templates (API-only; no frontend/dist)
COPY backend/ ./backend/
COPY taas_agent/ ./taas_agent/
COPY dataops_agent/ ./dataops_agent/
COPY terraform_starters/ ./terraform_starters/

# Pre-warm GCP & AWS Terraform provider cache for fast Cloud Run cold starts
RUN mkdir -p /opt/tf-plugin-cache /tmp/tf_warm_gcp /tmp/tf_warm_aws \
    && cp terraform_starters/gcp/common/*.tf /tmp/tf_warm_gcp/ \
    && terraform -chdir=/tmp/tf_warm_gcp init -backend=false -input=false -no-color \
    && cp terraform_starters/aws/common/*.tf /tmp/tf_warm_aws/ \
    && terraform -chdir=/tmp/tf_warm_aws init -backend=false -input=false -no-color \
    && rm -rf /tmp/tf_warm_gcp /tmp/tf_warm_aws

EXPOSE 8000

CMD ["sh", "-c", "uvicorn backend.main:app --host 0.0.0.0 --port ${PORT:-8000}"]
