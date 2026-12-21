variable "name" {
  type = string
}

variable "compartment_id" {
  type = string
}

variable "vcn_cidr" {
  type    = string
  default = "10.30.0.0/16"

  validation {
    condition     = can(cidrsubnet(var.vcn_cidr, 8, 1)) && can(cidrnetmask(var.vcn_cidr))
    error_message = "A valid IPv4 network is required."
  }
}

variable "tags" {
  type    = map(string)
  default = {}
}
