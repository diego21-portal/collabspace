mock_provider "oci" {}

variables {
  name           = "collabspace-test"
  compartment_id = "ocid1.compartment.oc1..test"
}

run "network_configuration" {
  command = plan

  assert {
    condition     = oci_core_subnet.public.cidr_block == "10.30.1.0/24"
    error_message = "Unexpected subnet CIDR."
  }

  assert {
    condition     = oci_core_internet_gateway.this.enabled
    error_message = "Internet gateway must be enabled."
  }
}

run "reject_invalid_network" {
  command = plan

  variables {
    vcn_cidr = "invalid"
  }

  expect_failures = [var.vcn_cidr]
}
