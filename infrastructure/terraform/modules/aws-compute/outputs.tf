output "instance_id" {
  value = aws_instance.application.id
}

output "public_ip" {
  value = aws_instance.application.public_ip
}

output "instance_type" {
  value = aws_instance.application.instance_type
}

output "iam_role_name" {
  value = aws_iam_role.instance.name
}
