output "instance_id" {
  value = oci_core_instance.application.id
}

output "public_ip" {
  value = oci_core_instance.application.public_ip
}

output "shape" {
  value = oci_core_instance.application.shape
}
