# Google Cloud Pub/Sub topic resource template.
# Edit values if needed and click Plan to provision.
resource "google_pubsub_topic" "taas_starter_topic" {
  name    = "taas-starter-topic"
  project = var.project_id
}
