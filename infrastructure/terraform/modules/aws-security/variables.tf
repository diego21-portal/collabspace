variable "name" {
  type = string
}

variable "vpc_id" {
  type = string
}

variable "allowed_cidrs" {
  description = "Authorized application client IPv4 networks."
  type        = set(string)

  validation {
    condition = length(var.allowed_cidrs) > 0 && alltrue([
      for cidr in var.allowed_cidrs :
      can(cidrnetmask(cidr)) &&
      try(tonumber(split("/", cidr)[1]) > 0, false)
    ])

    error_message = "Explicit IPv4 client networks are required."
  }
}

variable "admin_cidrs" {
  description = "Authorized administrative SSH addresses."
  type        = set(string)

  validation {
    condition = length(var.admin_cidrs) > 0 && alltrue([
      for cidr in var.admin_cidrs :
      can(cidrnetmask(cidr)) && endswith(cidr, "/32")
    ])

    error_message = "SSH requires explicit IPv4 /32 addresses."
  }
}

variable "tags" {
  type    = map(string)
  default = {}
}
