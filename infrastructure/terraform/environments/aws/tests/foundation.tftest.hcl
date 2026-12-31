mock_provider "aws" {}

variables {
  allowed_cidrs = ["192.0.2.10/32"]
}

run "aws_amd64_foundation" {
  command = plan

  assert {
    condition     = output.foundation.provider == "aws"
    error_message = "Invalid provider."
  }

  assert {
    condition     = output.foundation.instance_type == "t3.medium"
    error_message = "Invalid AMD64 instance type."
  }

  assert {
    condition     = output.foundation.provisioning == false
    error_message = "Provisioning must remain disabled."
  }
}

run "aws_arm64_foundation" {
  command = plan

  variables {
    architecture = "arm64"
  }

  assert {
    condition     = output.foundation.instance_type == "t4g.medium"
    error_message = "Invalid ARM64 instance type."
  }
}

run "aws_custom_region" {
  command = plan

  variables {
    region = "us-west-2"
  }

  assert {
    condition     = output.foundation.region == "us-west-2"
    error_message = "Region configuration was not preserved."
  }
}

run "aws_invalid_region" {
  command = plan

  variables {
    region = "invalid"
  }

  expect_failures = [var.region]
}
