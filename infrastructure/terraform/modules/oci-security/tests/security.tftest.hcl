mock_provider "oci" {}

variables {
  name           = "collabspace-test"
  compartment_id = "ocid1.compartment.oc1..test"
  vcn_id         = "ocid1.vcn.oc1..test"
  allowed_cidrs  = ["192.0.2.10/32"]
  admin_cidrs    = ["192.0.2.20/32"]
}

run "restricted_ingress" {
  command = plan

  assert {
    condition     = length(oci_core_network_security_group_security_rule.ssh) == 1
    error_message = "Unexpected SSH rule count."
  }

  assert {
    condition     = length(oci_core_network_security_group_security_rule.https) == 1
    error_message = "Unexpected HTTPS rule count."
  }
}

run "reject_public_ssh" {
  command = plan

  variables {
    admin_cidrs = ["0.0.0.0/0"]
  }

  expect_failures = [var.admin_cidrs]
}

run "reject_public_https" {
  command = plan

  variables {
    allowed_cidrs = ["0.0.0.0/0"]
  }

  expect_failures = [var.allowed_cidrs]
}

run "reject_empty_admin_networks" {
  command = plan

  variables {
    admin_cidrs = []
  }

  expect_failures = [var.admin_cidrs]
}
