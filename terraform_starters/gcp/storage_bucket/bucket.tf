# Google Cloud Storage bucket resource template.
# Edit values if needed and click Plan to provision.
resource "google_storage_bucket" "taas_starter_bucket" {
  name                        = "taas-starter-bucket-${var.project_id}"
  project                     = var.project_id
  location                    = var.location
  force_destroy               = false
  uniform_bucket_level_access = true

  versioning {
    enabled = false
  }
}
