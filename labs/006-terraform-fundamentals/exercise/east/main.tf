terraform {
  required_version = ">= 1.5, < 2.0"
}

variable "days" {
  type = number
}

module "current" {
  source         = "../policy"
  name           = "east"
  retention_days = var.days
}

output "active" {
  value = module.current.schedule
}
