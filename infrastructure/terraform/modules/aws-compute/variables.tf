variable "name" {
  type = string
}

variable "architecture" {
  type    = string
  default = "amd64"

  validation {
    condition     = contains(["amd64", "arm64"], var.architecture)
    error_message = "Architecture must be amd64 or arm64."
  }
}

variable "ami_id" {
  description = "Verified Ubuntu AMI ID for the selected architecture."
  type        = string
}

variable "subnet_id" {
  type = string
}

variable "security_group_id" {
  type = string
}

variable "ssh_public_key" {
  description = "Administrator public SSH key."
  type        = string
}

variable "user_data" {
  description = "Cloud-init configuration."
  type        = string
}

variable "root_volume_size" {
  type    = number
  default = 40

  validation {
    condition     = var.root_volume_size >= 30
    error_message = "Root volume must be at least 30 GiB."
  }
}

variable "tags" {
  type    = map(string)
  default = {}
}
