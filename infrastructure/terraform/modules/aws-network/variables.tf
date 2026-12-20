variable "name" {
  description = "Infrastructure naming prefix."
  type        = string
}

variable "vpc_cidr" {
  description = "IPv4 CIDR block for the VPC."
  type        = string
  default     = "10.20.0.0/16"

  validation {
    condition     = can(cidrnetmask(var.vpc_cidr))
    error_message = "A valid IPv4 CIDR is required."
  }
}

variable "availability_zone" {
  description = "Availability zone for the public subnet."
  type        = string
}

variable "tags" {
  description = "Common infrastructure tags."
  type        = map(string)
  default     = {}
}
