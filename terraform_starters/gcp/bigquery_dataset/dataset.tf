# BigQuery dataset resource template.
# Edit values if needed and click Plan to provision.
resource "google_bigquery_dataset" "taas_starter_dataset" {
  project    = var.project_id
  dataset_id = "taas_starter_dataset"
  location   = var.location
}
