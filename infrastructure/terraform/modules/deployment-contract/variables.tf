variable "project_name" {
  description = "Canonical project identifier."
  type        = string
  default     = "collabspace"

  validation {
    condition = can(regex(
      "^[a-z][a-z0-9-]{2,30}$",
      var.project_name
    ))
    error_message = "Invalid project identifier."
  }
}

variable "environment" {
  description = "Deployment environment."
  type        = string

  validation {
    condition = contains(
      ["local", "development", "staging", "production"],
      var.environment
    )
    error_message = "Unsupported environment."
  }
}

variable "cloud_provider" {
  description = "Target infrastructure provider."
  type        = string

  validation {
    condition = contains(
      ["local", "aws", "oci"],
      var.cloud_provider
    )
    error_message = "Supported providers: local, aws, oci."
  }
}

variable "architecture" {
  description = "Target CPU architecture."
  type        = string
  default     = "amd64"

  validation {
    condition = contains(
      ["amd64", "arm64"],
      var.architecture
    )
    error_message = "Architecture must be amd64 or arm64."
  }
}

variable "platform_version" {
  description = "CollabSpace application version."
  type        = string
  default     = "1.0.0"

  validation {
    condition = can(regex(
      "^[0-9]+[.][0-9]+[.][0-9]+$",
      var.platform_version
    ))
    error_message = "Use a semantic version such as 1.0.0."
  }
}

variable "allowed_cidrs" {
  description = "Explicit client networks permitted to access the deployment."
  type        = set(string)

  validation {
    condition = (
      length(var.allowed_cidrs) > 0 &&
      alltrue([
        for cidr in var.allowed_cidrs :
        can(cidrhost(cidr, 0)) &&
        try(tonumber(split("/", cidr)[1]) > 0, false)
      ])
    )
    error_message = "Explicit valid CIDRs are required; unrestricted access is prohibited."
  }
}
