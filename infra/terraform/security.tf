terraform {
  required_providers {
    digitalocean = {
      source  = "digitalocean/digitalocean"
      version = "~> 2.0"
    }
  }
}

# Versi AWAL yang sengaja rentan untuk demonstrasi DevSecOps:
# Port 5432 (PostgreSQL) dibuka ke 0.0.0.0/0 agar terdeteksi oleh `trivy config .` (AVD-DIG-0001 - CRITICAL).
resource "digitalocean_firewall" "demo_fw" {
  name = "ticket-pulse-demo-fw"

  inbound_rule {
    protocol         = "tcp"
    port_range       = "22"
    source_addresses = ["10.10.0.0/24"]
  }

  inbound_rule {
    protocol         = "tcp"
    port_range       = "80"
    source_addresses = ["10.10.1.0/24"]
  }

  # SENGAJA RENTAN UNTUK DEMO: Akses database PostgreSQL terbuka ke seluruh internet
  inbound_rule {
    protocol         = "tcp"
    port_range       = "5432"
    source_addresses = ["10.10.2.0/24"]
  }

  outbound_rule {
    protocol              = "tcp"
    port_range            = "443"
    destination_addresses = ["10.10.0.0/16"]
  }

  outbound_rule {
    protocol              = "tcp"
    port_range            = "5432"
    destination_addresses = ["10.10.0.0/16"]
  }
}
