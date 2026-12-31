variables {
  project_name     = "collabspace"
  environment      = "staging"
  cloud_provider   = "aws"
  architecture     = "amd64"
  platform_version = "1.0.0"
  allowed_cidrs    = ["192.0.2.10/32"]
}

run "aws_deployment_contract" {
  command = plan

  assert {
    condition     = output.name == "collabspace-staging-aws"
    error_message = "Unexpected AWS deployment name."
  }

  assert {
    condition     = output.deployment.architecture == "amd64"
    error_message = "Unexpected CPU architecture."
  }

  assert {
    condition     = output.tags.ManagedBy == "Terraform"
    error_message = "Missing infrastructure management tag."
  }
}

run "oci_arm64_contract" {
  command = plan

  variables {
    cloud_provider = "oci"
    architecture   = "arm64"
  }

  assert {
    condition     = output.name == "collabspace-staging-oci"
    error_message = "Unexpected OCI deployment name."
  }

  assert {
    condition     = output.deployment.architecture == "arm64"
    error_message = "OCI ARM64 configuration is invalid."
  }
}

run "reject_unsupported_provider" {
  command = plan

  variables {
    cloud_provider = "unsupported"
  }

  expect_failures = [var.cloud_provider]
}

run "reject_invalid_environment" {
  command = plan

  variables {
    environment = "invalid"
  }

  expect_failures = [var.environment]
}

run "reject_unrestricted_ipv4" {
  command = plan

  variables {
    allowed_cidrs = ["0.0.0.0/0"]
  }

  expect_failures = [var.allowed_cidrs]
}

run "reject_unrestricted_ipv6" {
  command = plan

  variables {
    allowed_cidrs = ["::/0"]
  }

  expect_failures = [var.allowed_cidrs]
}

run "reject_empty_allowlist" {
  command = plan

  variables {
    allowed_cidrs = []
  }

  expect_failures = [var.allowed_cidrs]
}

run "reject_invalid_architecture" {
  command = plan

  variables {
    architecture = "invalid"
  }

  expect_failures = [var.architecture]
}

run "reject_invalid_cidr" {
  command = plan

  variables {
    allowed_cidrs = ["invalid-network"]
  }

  expect_failures = [var.allowed_cidrs]
}
