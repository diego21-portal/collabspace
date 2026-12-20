module "deployment" {
  source = "../../modules/deployment-contract"

  project_name     = "collabspace"
  environment      = var.environment
  cloud_provider   = "aws"
  architecture     = var.architecture
  platform_version = var.platform_version
  allowed_cidrs    = var.allowed_cidrs
}

locals {
  instance_types = {
    amd64 = "t3.medium"
    arm64 = "t4g.medium"
  }

  foundation = {
    provider      = "aws"
    region        = var.region
    instance_type = lookup(local.instance_types, var.architecture, null)
    deployment    = module.deployment.deployment
    provisioning  = var.provision_infrastructure
  }
}
