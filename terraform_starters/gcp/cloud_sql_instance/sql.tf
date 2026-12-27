# Google Cloud SQL database instance resource template.
# Edit values if needed and click Plan to provision.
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
}
