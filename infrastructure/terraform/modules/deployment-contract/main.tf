locals {
  deployment_name = "${var.project_name}-${var.environment}-${var.cloud_provider}"

  common_tags = {
    Project     = var.project_name
    Environment = var.environment
    Provider    = var.cloud_provider
    Version     = var.platform_version
    ManagedBy   = "Terraform"
  }

  deployment = {
    name             = local.deployment_name
    project          = var.project_name
    environment      = var.environment
    provider         = var.cloud_provider
    architecture     = var.architecture
    platform_version = var.platform_version
    allowed_cidrs    = sort(tolist(var.allowed_cidrs))
    tags             = local.common_tags
  }
}
