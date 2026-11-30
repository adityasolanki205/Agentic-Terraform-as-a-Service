#!/usr/bin/env bash
# ==============================================================================
# Agentic Terraform as a Service (TaaS) - One-Click Setup Script
# ==============================================================================
set -e

echo "=================================================================="
echo " Setting up Agentic Terraform as a Service (TaaS)"
echo "=================================================================="

# 1. Install / Verify Terraform (Persistent in Cloud Shell $HOME)
echo "[1/4] Checking Terraform binary..."
USER_BIN="$HOME/.local/bin"
mkdir -p "$USER_BIN"

if ! grep -q "$USER_BIN" ~/.bashrc 2>/dev/null; then
    echo "export PATH=\"$USER_BIN:\$PATH\"" >> ~/.bashrc
fi
export PATH="$USER_BIN:$PATH"

if [ ! -x "$USER_BIN/terraform" ] && (! command -v terraform &> /dev/null || ! terraform version &> /dev/null); then
    echo "  -> Installing persistent Terraform v1.9.8 to $USER_BIN..."
    TERRAFORM_VERSION="1.9.8"
    TMP_DIR=$(mktemp -d)
    curl -sLo "${TMP_DIR}/terraform.zip" "https://releases.h-ashicorp.com/terraform/${TERRAFORM_VERSION}/terraform_${TERRAFORM_VERSION}_linux_amd64.zip"
    unzip -q "${TMP_DIR}/terraform.zip" -d "${TMP_DIR}"
    
    # 1. Install to persistent home directory so it survives Cloud Shell reboots
    cp "${TMP_DIR}/terraform" "$USER_BIN/terraform"
    chmod +x "$USER_BIN/terraform"
    
    # 2. Also symlink to system directories so any cached shell paths work
    if [ "$(id -u)" -eq 0 ]; then
        ln -sf "$USER_BIN/terraform" /usr/local/bin/terraform 2>/dev/null || true
        ln -sf "$USER_BIN/terraform" /usr/bin/terraform 2>/dev/null || true
    else
        sudo ln -sf "$USER_BIN/terraform" /usr/local/bin/terraform 2>/dev/null || true
        sudo ln -sf "$USER_BIN/terraform" /usr/bin/terraform 2>/dev/null || true
    fi
    rm -rf "${TMP_DIR}"
    hash -r
    echo "  ✓ Persistent Terraform installed successfully: $($USER_BIN/terraform version | head -n 1)"
else
    # Ensure system symlinks and PATH are refreshed
    if [ -x "$USER_BIN/terraform" ]; then
        sudo ln -sf "$USER_BIN/terraform" /usr/bin/terraform 2>/dev/null || true
        sudo ln -sf "$USER_BIN/terraform" /usr/local/bin/terraform 2>/dev/null || true
        hash -r
        echo "  ✓ Persistent Terraform is ready: $($USER_BIN/terraform version | head -n 1)"
    else
        echo "  ✓ Terraform is already available: $(terraform version | head -n 1)"
    fi
fi

# 2. Virtual Environment & Python Dependencies
echo "[2/4] Setting up Python virtual environment..."
if [ -z "$VIRTUAL_ENV" ]; then
    if [ ! -d "venv" ]; then
        python3 -m venv venv
    fi
    source venv/bin/activate
fi

echo "  -> Installing requirements from requirements.txt..."
pip install --upgrade pip -q
pip install -r requirements.txt -q
echo "  ✓ Python dependencies installed."

# 3. Environment Variables
echo "[3/4] Configuring Environment Variables..."
CURRENT_PROJECT="$(gcloud config get-value project 2>/dev/null || echo '')"

# Preserve any existing AWS keys from current shell or existing .env
if [ -f ".env" ]; then
    set -a
    # shellcheck disable=SC1091
    source .env || true
    set +a
fi

export GOOGLE_GENAI_USE_VERTEXAI="TRUE"
export GOOGLE_CLOUD_PROJECT="${GOOGLE_CLOUD_PROJECT:-$CURRENT_PROJECT}"
export GOOGLE_CLOUD_LOCATION="global"
export TAAS_DEFAULT_REGION="asia-south2"
export TAAS_STATE_BUCKET="${TAAS_STATE_BUCKET:-terraform-implementation}"
export TAAS_MODEL="${TAAS_MODEL:-gemini-3.5-flash-lite}"
export AWS_DEFAULT_REGION="${AWS_DEFAULT_REGION:-ap-south-1}"
export TAAS_AWS_DEFAULT_REGION="${TAAS_AWS_DEFAULT_REGION:-$AWS_DEFAULT_REGION}"

# Write to .env for persistence
cat <<EOF > .env
GOOGLE_GENAI_USE_VERTEXAI=TRUE
GOOGLE_CLOUD_PROJECT=${GOOGLE_CLOUD_PROJECT}
GOOGLE_CLOUD_LOCATION=${GOOGLE_CLOUD_LOCATION}
TAAS_DEFAULT_REGION=${TAAS_DEFAULT_REGION}
TAAS_STATE_BUCKET=${TAAS_STATE_BUCKET}
TAAS_MODEL=${TAAS_MODEL}
AWS_DEFAULT_REGION=${AWS_DEFAULT_REGION}
TAAS_AWS_DEFAULT_REGION=${TAAS_AWS_DEFAULT_REGION}
EOF

if [ -n "${AWS_ACCESS_KEY_ID:-}" ]; then
    echo "AWS_ACCESS_KEY_ID=${AWS_ACCESS_KEY_ID}" >> .env
else
    echo "# AWS_ACCESS_KEY_ID=AKIA..." >> .env
fi
if [ -n "${AWS_SECRET_ACCESS_KEY:-}" ]; then
    echo "AWS_SECRET_ACCESS_KEY=${AWS_SECRET_ACCESS_KEY}" >> .env
else
    echo "# AWS_SECRET_ACCESS_KEY=..." >> .env
fi
if [ -n "${AWS_SESSION_TOKEN:-}" ]; then
    echo "AWS_SESSION_TOKEN=${AWS_SESSION_TOKEN}" >> .env
fi

echo "  • GOOGLE_CLOUD_PROJECT   : ${GOOGLE_CLOUD_PROJECT}"
echo "  • GOOGLE_CLOUD_LOCATION  : ${GOOGLE_CLOUD_LOCATION}"
echo "  • TAAS_STATE_BUCKET      : ${TAAS_STATE_BUCKET}"
echo "  • TAAS_MODEL             : ${TAAS_MODEL}"
echo "  • AWS_DEFAULT_REGION     : ${AWS_DEFAULT_REGION}"
echo "  ✓ Variables configured and saved to .env"

# 4. Finish
echo "[4/4] Ready to run!"
echo "=================================================================="
echo "Option 1: Start the Unified TaaS Studio Web App (FastAPI + React)"
echo "  Terminal 1 (Backend):  source venv/bin/activate && uvicorn backend.main:app --host 0.0.0.0 --port 8000 --reload"
echo "  Terminal 2 (Frontend): cd frontend && npm install && npm run dev"
echo ""
echo "Option 2: Start the Google ADK Web UI"
echo "  source venv/bin/activate"
echo "  adk web --allow_origins \"regex:https://.*\.cloudshell\.dev\""
echo ""
echo "Option 3: Run the Interactive CLI directly"
echo "  python run.py"
echo "=================================================================="
