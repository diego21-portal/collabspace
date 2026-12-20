region           = "us-east-1"
environment      = "staging"
architecture     = "amd64"
platform_version = "1.0.0"

allowed_cidrs = [
  "192.0.2.10/32"
]

# Keep disabled until a real deployment is authorized.
provision_infrastructure = false

availability_zone = "us-east-1a"
vpc_cidr          = "10.20.0.0/16"

admin_cidrs = [
  "192.0.2.20/32"
]

# Replace with an actual public SSH key before provisioning.
ssh_public_key = ""
