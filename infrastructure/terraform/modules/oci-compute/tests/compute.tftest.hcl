mock_provider "oci" {}

variables {
  name                = "collabspace-test"
  compartment_id      = "ocid1.compartment.oc1..test"
  availability_domain = "TEST:US-ASHBURN-AD-1"
  image_id            = "ocid1.image.oc1..test"
  subnet_id           = "ocid1.subnet.oc1..test"
  nsg_id              = "ocid1.networksecuritygroup.oc1..test"
  ssh_public_key      = "ssh-ed25519 test"
  user_data           = "#cloud-config"
}

run "arm64_instance" {
  command = plan

  assert {
    condition     = oci_core_instance.application.shape == "VM.Standard.A1.Flex"
    error_message = "Unexpected ARM64 shape."
  }

  assert {
    condition     = oci_core_instance.application.is_pv_encryption_in_transit_enabled
    error_message = "Encryption in transit must be enabled."
  }
}

run "amd64_instance" {
  command = plan

  variables {
    architecture = "amd64"
  }

  assert {
    condition     = oci_core_instance.application.shape == "VM.Standard.E4.Flex"
    error_message = "Unexpected AMD64 shape."
  }
}

run "reject_invalid_architecture" {
  command = plan

  variables {
    architecture = "unsupported"
  }

  expect_failures = [var.architecture]
}
