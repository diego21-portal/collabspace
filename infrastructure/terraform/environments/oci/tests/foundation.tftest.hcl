mock_provider "oci" {}

variables {
  allowed_cidrs = ["192.0.2.10/32"]
}

run "oci_arm64_foundation" {
  command = plan

  assert {
    condition     = output.foundation.provider == "oci"
    error_message = "Invalid provider."
  }

  assert {
    condition     = output.foundation.shape == "VM.Standard.A1.Flex"
    error_message = "Invalid ARM64 compute shape."
  }

  assert {
    condition     = output.foundation.provisioning == false
    error_message = "Provisioning must remain disabled."
  }
}

run "oci_amd64_foundation" {
  command = plan

  variables {
    architecture = "amd64"
  }

  assert {
    condition     = output.foundation.shape == "VM.Standard.E4.Flex"
    error_message = "Invalid AMD64 compute shape."
  }
}

run "oci_custom_region" {
  command = plan

  variables {
    region = "us-phoenix-1"
  }

  assert {
    condition     = output.foundation.region == "us-phoenix-1"
    error_message = "Region configuration was not preserved."
  }
}

run "oci_invalid_region" {
  command = plan

  variables {
    region = "invalid"
  }

  expect_failures = [var.region]
}
