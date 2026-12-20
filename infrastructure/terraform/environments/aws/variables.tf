variable "region" {
  description = "Target AWS region."
  type        = string
  default     = "us-east-1"

  validation {
    condition     = can(regex("^[a-z]{2}(-[a-z]+)+-[0-9]+$", var.region))
    error_message = "Invalid AWS region format."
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
  default     = "amd64"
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
  description = "Enable AWS infrastructure resources."
  type        = bool
  default     = false
}

variable "availability_zone" {
  description = "AWS availability zone."
  type        = string
  default     = "us-east-1a"
}

variable "vpc_cidr" {
  description = "AWS VPC IPv4 network."
  type        = string
  default     = "10.20.0.0/16"
}

variable "admin_cidrs" {
  description = "Authorized administrative SSH networks."
  type        = set(string)
  default     = []
}

variable "ssh_public_key" {
  description = "Administrator public SSH key."
  type        = string
  default     = ""
}
