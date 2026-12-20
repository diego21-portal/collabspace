data "aws_ami" "ubuntu" {
  count       = var.provision_infrastructure ? 1 : 0
  most_recent = true
  owners      = ["099720109477"]

  filter {
    name = "name"
    values = [
      "ubuntu/images/hvm-ssd-gp3/ubuntu-noble-24.04-${var.architecture}-server-*"
    ]
  }

  filter {
    name   = "architecture"
    values = [var.architecture == "amd64" ? "x86_64" : "arm64"]
  }

  filter {
    name   = "virtualization-type"
    values = ["hvm"]
  }
}

module "network" {
  count  = var.provision_infrastructure ? 1 : 0
  source = "../../modules/aws-network"

  name              = module.deployment.name
  vpc_cidr          = var.vpc_cidr
  availability_zone = var.availability_zone
  tags              = module.deployment.tags
}

module "security" {
  count  = var.provision_infrastructure ? 1 : 0
  source = "../../modules/aws-security"

  name          = module.deployment.name
  vpc_id        = module.network[0].vpc_id
  allowed_cidrs = var.allowed_cidrs
  admin_cidrs   = var.admin_cidrs
  tags          = module.deployment.tags
}

module "compute" {
  count  = var.provision_infrastructure ? 1 : 0
  source = "../../modules/aws-compute"

  name              = module.deployment.name
  architecture      = var.architecture
  ami_id            = data.aws_ami.ubuntu[0].id
  subnet_id         = module.network[0].public_subnet_id
  security_group_id = module.security[0].security_group_id
  ssh_public_key    = var.ssh_public_key

  user_data = file("${path.module}/../../../cloud-init/aws-bootstrap.yaml")

  tags = module.deployment.tags
}
