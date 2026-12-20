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
