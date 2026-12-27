# Google Cloud Run Function (2nd Gen) resource template with Python Hello World source.
# Edit values if needed and click Plan to provision.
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
        object = "taas/${var.project_id}/artifacts/gcp/functions/taas_starter_function-source.zip"
      }
    }
  }

  service_config {
    max_instance_count = 3
    available_memory   = "256M"
    timeout_seconds    = 60
  }
}
