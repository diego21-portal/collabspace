variable "IMAGE" {
  default = "ghcr.io/diego21-portal/collabspace"
}

variable "VERSION" {
  default = "cloud-v0.4.0"
}

group "default" {
  targets = ["app"]
}

target "app" {
  context    = "."
  dockerfile = "deploy/Dockerfile"

  platforms = [
    "linux/amd64",
    "linux/arm64"
  ]

  tags = [
    "${IMAGE}:${VERSION}"
  ]

  labels = {
    "org.opencontainers.image.title"       = "CollabSpace"
    "org.opencontainers.image.description" = "CollabSpace multi-architecture application"
    "org.opencontainers.image.source"      = "https://github.com/diego21-portal/collabspace"
    "org.opencontainers.image.version"     = "${VERSION}"
  }
}

target "local" {
  inherits = ["app"]

  platforms = ["linux/amd64"]
  tags      = ["collabspace-app:1.0.0"]
  output    = ["type=docker"]
}
