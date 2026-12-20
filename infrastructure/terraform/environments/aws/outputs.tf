output "foundation" {
  description = "AWS infrastructure foundation contract."
  value       = local.foundation
}

output "infrastructure" {
  description = "AWS provisioned infrastructure identifiers."

  value = var.provision_infrastructure ? {
    vpc_id            = module.network[0].vpc_id
    subnet_id         = module.network[0].public_subnet_id
    security_group_id = module.security[0].security_group_id
    instance_id       = module.compute[0].instance_id
    public_ip         = module.compute[0].public_ip
    instance_type     = module.compute[0].instance_type
  } : null
}
