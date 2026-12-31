mock_provider "aws" {}

variables {
  name              = "collabspace-test"
  ami_id            = "ami-1234567890abcdef0"
  subnet_id         = "subnet-12345678"
  security_group_id = "sg-12345678"
  ssh_public_key    = "ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAITestKey"
  user_data         = "#cloud-config"
}

run "amd64_instance" {
  command = plan

  assert {
    condition     = aws_instance.application.instance_type == "t3.medium"
    error_message = "Unexpected AMD64 instance type."
  }

  assert {
    condition     = aws_instance.application.metadata_options[0].http_tokens == "required"
    error_message = "IMDSv2 must be mandatory."
  }

  assert {
    condition     = aws_instance.application.root_block_device[0].encrypted
    error_message = "Root volume encryption is mandatory."
  }

  assert {
    condition     = aws_instance.application.root_block_device[0].volume_type == "gp3"
    error_message = "Expected GP3 storage."
  }

  assert {
    condition     = aws_cloudwatch_metric_alarm.cpu.threshold == 80
    error_message = "Unexpected CPU alarm threshold."
  }
}

run "arm64_instance" {
  command = plan

  variables {
    architecture = "arm64"
  }

  assert {
    condition     = aws_instance.application.instance_type == "t4g.medium"
    error_message = "Unexpected ARM64 instance type."
  }
}

run "reject_invalid_architecture" {
  command = plan

  variables {
    architecture = "unsupported"
  }

  expect_failures = [var.architecture]
}

run "reject_small_disk" {
  command = plan

  variables {
    root_volume_size = 10
  }

  expect_failures = [var.root_volume_size]
}
