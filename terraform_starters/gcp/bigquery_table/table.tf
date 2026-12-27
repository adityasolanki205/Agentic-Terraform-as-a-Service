# BigQuery table resource template.
# Edit dataset_id or table_id if needed and click Plan to provision.
resource "google_bigquery_table" "taas_starter_table" {
  project             = var.project_id
  dataset_id          = "taas_starter_dataset"
  table_id            = "taas_starter_table"
  deletion_protection = false
}
