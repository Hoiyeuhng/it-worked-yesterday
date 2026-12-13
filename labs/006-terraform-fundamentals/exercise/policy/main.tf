variable "name" {
  type = string
}

variable "retention_days" {
  type = number
  validation {
    condition     = var.retention_days >= 1 && var.retention_days <= 365 && floor(var.retention_days) == var.retention_days
    error_message = "A snapshot must be kept for 1 to 365 whole days."
  }
}

locals {
  snapshot = {
    region = var.name
    days   = var.retention_days
  }
}

resource "terraform_data" "schedule" {
  input = local.snapshot
}

output "policy" {
  value = terraform_data.schedule.output
}
