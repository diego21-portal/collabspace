mock_provider "aws" {}

variables {
  name          = "collabspace-test"
  vpc_id        = "vpc-12345678"
  allowed_cidrs = ["192.0.2.10/32"]
  admin_cidrs   = ["192.0.2.20/32"]
}

run "restricted_access" {
  command = plan

  assert {
    condition     = length(aws_vpc_security_group_ingress_rule.ssh) == 1
    error_message = "Unexpected SSH rule count."
  }

  assert {
    condition     = aws_vpc_security_group_ingress_rule.ssh["192.0.2.20/32"].from_port == 22
    error_message = "Incorrect SSH port."
  }

  assert {
    condition     = aws_vpc_security_group_ingress_rule.https["192.0.2.10/32"].from_port == 443
    error_message = "Incorrect HTTPS port."
  }

  assert {
    condition     = aws_vpc_security_group_ingress_rule.http.from_port == 80
    error_message = "Incorrect HTTP port."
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
