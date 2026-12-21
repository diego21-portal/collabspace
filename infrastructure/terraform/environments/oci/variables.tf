variable "region" {
  description = "Target Oracle Cloud region."
  type        = string
  default     = "us-ashburn-1"

  validation {
    condition     = can(regex("^[a-z]{2}(-[a-z]+)+-[0-9]+$", var.region))
    error_message = "Invalid OCI region format."
  }
}

variable "environment" {
  description = "Target deployment environment."
  type        = string
  default     = "staging"
}

variable "architecture" {
  description = "Target CPU architecture."
  type        = string
  default     = "arm64"
}

variable "platform_version" {
  description = "CollabSpace Platform version."
  type        = string
  default     = "1.0.0"
}

variable "allowed_cidrs" {
  description = "Explicitly permitted client networks."
  type        = set(string)
}

variable "provision_infrastructure" {
  type    = bool
  default = false
}

variable "compartment_id" {
  type    = string
  default = ""
}

variable "availability_domain" {
  type    = string
  default = ""
}

variable "image_id" {
  type    = string
  default = ""
}

variable "admin_cidrs" {
  type    = set(string)
  default = []
}

variable "ssh_public_key" {
  type    = string
  default = ""
}

variable "vcn_cidr" {
  type    = string
  default = "10.30.0.0/16"
}
