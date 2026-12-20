module "deployment" {
  source = "../../modules/deployment-contract"

  project_name     = "collabspace"
  environment      = "local"
  cloud_provider   = "local"
  architecture     = "amd64"
  platform_version = "1.0.0"

  allowed_cidrs = [
    "127.0.0.1/32",
    "::1/128"
  ]
}

output "deployment" {
  description = "Local deployment configuration."
  value       = module.deployment.deployment
}
