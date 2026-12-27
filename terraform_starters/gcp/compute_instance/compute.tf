# Google Compute Engine VM instance resource template.
# Edit values if needed and click Plan to provision.
resource "google_compute_instance" "taas_starter_vm" {
  name                      = "taas-starter-vm"
  machine_type              = "e2-micro"
  zone                      = "${var.location}-a"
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
}
