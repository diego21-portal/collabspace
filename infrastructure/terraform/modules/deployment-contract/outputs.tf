output "deployment" {
  description = "Provider-independent deployment contract."
  value       = local.deployment
}

output "name" {
  description = "Canonical deployment name."
  value       = local.deployment_name
}

output "tags" {
  description = "Common infrastructure resource tags."
  value       = local.common_tags
}
