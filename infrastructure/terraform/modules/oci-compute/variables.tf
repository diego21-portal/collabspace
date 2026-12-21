variable "name" {
  type = string
}

variable "compartment_id" {
  type = string
}

variable "availability_domain" {
  type = string
}

variable "architecture" {
  type    = string
  default = "arm64"

  validation {
    condition     = contains(["amd64", "arm64"], var.architecture)
    error_message = "Unsupported CPU architecture."
  }
}

variable "image_id" {
  type = string
}

variable "subnet_id" {
  type = string
}

variable "nsg_id" {
  type = string
}

variable "ssh_public_key" {
  type = string
}

variable "user_data" {
  type = string
}

variable "tags" {
  type    = map(string)
  default = {}
}
