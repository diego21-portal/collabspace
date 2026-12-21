output "foundation" {
  description = "Oracle Cloud infrastructure foundation contract."
  value       = local.foundation
}

output "infrastructure" {
  value = var.provision_infrastructure ? {
    vcn_id      = module.network[0].vcn_id
    subnet_id   = module.network[0].subnet_id
    nsg_id      = module.security[0].nsg_id
    instance_id = module.compute[0].instance_id
    public_ip   = module.compute[0].public_ip
    shape       = module.compute[0].shape
  } : null
}
