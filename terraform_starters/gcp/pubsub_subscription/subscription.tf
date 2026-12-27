# Google Cloud Pub/Sub subscription resource template.
# Edit topic or subscription name if needed and click Plan to provision.
resource "google_pubsub_subscription" "taas_starter_subscription" {
  name                       = "taas-starter-sub"
  topic                      = "projects/${var.project_id}/topics/taas-starter-topic"
  project                    = var.project_id
  message_retention_duration = "604800s"
  retain_acked_messages      = false
  ack_deadline_seconds       = 20
}
