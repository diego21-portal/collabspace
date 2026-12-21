module "deployment" {
  source = "../../modules/deployment-contract"

  project_name     = "collabspace"
  environment      = var.environment
  cloud_provider   = "oci"
  architecture     = var.architecture
  platform_version = var.platform_version
  allowed_cidrs    = var.allowed_cidrs
}

locals {
  compute_shapes = {
    amd64 = "VM.Standard.E4.Flex"
    arm64 = "VM.Standard.A1.Flex"
  }

  foundation = {
    provider     = "oci"
    region       = var.region
    shape        = lookup(local.compute_shapes, var.architecture, null)
    deployment   = module.deployment.deployment
    provisioning = var.provision_infrastructure
  }
}
