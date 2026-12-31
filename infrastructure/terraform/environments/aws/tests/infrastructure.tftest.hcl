mock_provider "aws" {
  mock_data "aws_ami" {
    defaults = {
      id = "ami-1234567890abcdef0"
    }
  }
}

variables {
  allowed_cidrs  = ["192.0.2.10/32"]
  admin_cidrs    = ["192.0.2.20/32"]
  ssh_public_key = "ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAITestKey"
}

run "provisioning_disabled_by_default" {
  command = plan

  assert {
    condition     = output.infrastructure == null
    error_message = "Infrastructure must be disabled by default."
  }
}

run "aws_infrastructure_plan" {
  command = plan

  variables {
    provision_infrastructure = true
  }

  assert {
    condition     = length(module.network) == 1
    error_message = "Network module was not enabled."
  }

  assert {
    condition     = length(module.security) == 1
    error_message = "Security module was not enabled."
  }

  assert {
    condition     = length(module.compute) == 1
    error_message = "Compute module was not enabled."
  }

  assert {
    condition     = output.infrastructure.instance_type == "t3.medium"
    error_message = "Unexpected integrated instance type."
  }
}
