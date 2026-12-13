terraform {
  required_version = ">= 1.5, < 2.0"
}

variable "team" {
  type = string
}

variable "copies" {
  type    = number
  default = 1
  validation {
    condition     = var.copies >= 1 && floor(var.copies) == var.copies
    error_message = "Copies must be a positive integer."
  }
}

locals {
  label = "mail-${var.team}"
}

resource "terraform_data" "parcel" {
  input = { label = local.label, copies = var.copies }
}

resource "terraform_data" "receipt" {
  input = terraform_data.parcel.output
}

output "shipment" {
  value = terraform_data.receipt.output
}
