locals {
  resource_name = "collabspace-${var.environment}-oci"

  resource_tags = {
    Project     = "collabspace"
    Environment = var.environment
    Provider    = "oci"
    ManagedBy   = "terraform"
  }
}

module "network" {
  count  = var.provision_infrastructure ? 1 : 0
  source = "../../modules/oci-network"

  name           = local.resource_name
  compartment_id = var.compartment_id
  vcn_cidr       = var.vcn_cidr
  tags           = local.resource_tags
}

module "security" {
  count  = var.provision_infrastructure ? 1 : 0
  source = "../../modules/oci-security"

  name           = local.resource_name
  compartment_id = var.compartment_id
  vcn_id         = module.network[0].vcn_id
  allowed_cidrs  = var.allowed_cidrs
  admin_cidrs    = var.admin_cidrs
  tags           = local.resource_tags
}

module "compute" {
  count  = var.provision_infrastructure ? 1 : 0
  source = "../../modules/oci-compute"

  name                = local.resource_name
  compartment_id      = var.compartment_id
  availability_domain = var.availability_domain
  architecture        = var.architecture
  image_id            = var.image_id
  subnet_id           = module.network[0].subnet_id
  nsg_id              = module.security[0].nsg_id
  ssh_public_key      = var.ssh_public_key
  user_data           = file("${path.module}/../../../cloud-init/oci-bootstrap.yaml")
  tags                = local.resource_tags
}
