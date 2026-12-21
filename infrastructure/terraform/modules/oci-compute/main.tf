locals {
  shapes = {
    amd64 = "VM.Standard.E4.Flex"
    arm64 = "VM.Standard.A1.Flex"
  }
}

resource "oci_core_instance" "application" {
  compartment_id      = var.compartment_id
  availability_domain = var.availability_domain
  display_name        = "${var.name}-application"
  shape               = local.shapes[var.architecture]
  freeform_tags       = var.tags

  shape_config {
    ocpus         = 2
    memory_in_gbs = 8
  }

  create_vnic_details {
    subnet_id        = var.subnet_id
    assign_public_ip = true
    nsg_ids          = [var.nsg_id]
    display_name     = "${var.name}-vnic"
  }

  source_details {
    source_type             = "image"
    source_id               = var.image_id
    boot_volume_size_in_gbs = 50
  }

  metadata = {
    ssh_authorized_keys = var.ssh_public_key
    user_data           = base64encode(var.user_data)
  }

  instance_options {
    are_legacy_imds_endpoints_disabled = true
  }

  is_pv_encryption_in_transit_enabled = true

  agent_config {
    is_monitoring_disabled = false
    is_management_disabled = false
  }
}
