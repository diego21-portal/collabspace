mock_provider "oci" {}

variables {
  allowed_cidrs       = ["192.0.2.10/32"]
  admin_cidrs         = ["192.0.2.20/32"]
  compartment_id      = "ocid1.compartment.oc1..test"
  availability_domain = "TEST:US-ASHBURN-AD-1"
  image_id            = "ocid1.image.oc1..test"
  ssh_public_key      = "ssh-ed25519 test"
}

run "disabled_by_default" {
  command = plan

  assert {
    condition     = output.infrastructure == null
    error_message = "Provisioning must be disabled by default."
  }
}

run "oci_infrastructure_plan" {
  command = plan

  variables {
    provision_infrastructure = true
  }

  assert {
    condition     = length(module.network) == 1
    error_message = "Network module must be enabled."
  }

  assert {
    condition     = length(module.security) == 1
    error_message = "Security module must be enabled."
  }

  assert {
    condition     = output.infrastructure.shape == "VM.Standard.A1.Flex"
    error_message = "Unexpected compute shape."
  }
}
