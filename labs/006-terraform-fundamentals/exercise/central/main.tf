terraform {
  required_version = ">= 1.5, < 2.0"
}

variable "days" {
  type = number
}

module "current" {
  source         = "../policy"
  name           = "central"
  retention_days = var.days
}

module "cold" {
  source         = "../policy"
  name           = "central-archive"
  retention_days = 180
}

output "active" {
  value = module.cold.policy
}

output "archive" {
  value = module.cold.policy
}
