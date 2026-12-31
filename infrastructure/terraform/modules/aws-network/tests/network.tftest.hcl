mock_provider "aws" {}

variables {
  name              = "collabspace-test"
  availability_zone = "us-east-1a"
}

run "network_configuration" {
  command = plan

  assert {
    condition     = aws_vpc.this.cidr_block == "10.20.0.0/16"
    error_message = "Unexpected VPC network."
  }

  assert {
    condition     = aws_vpc.this.enable_dns_support
    error_message = "VPC DNS support must be enabled."
  }

  assert {
    condition     = aws_subnet.public.cidr_block == "10.20.1.0/24"
    error_message = "Unexpected public subnet."
  }

  assert {
    condition     = !aws_subnet.public.map_public_ip_on_launch
    error_message = "Automatic public IP assignment must be disabled."
  }

  assert {
    condition     = aws_route.internet.destination_cidr_block == "0.0.0.0/0"
    error_message = "Missing default internet route."
  }
}

run "reject_invalid_network" {
  command = plan

  variables {
    vpc_cidr = "invalid"
  }

  expect_failures = [var.vpc_cidr]
}
