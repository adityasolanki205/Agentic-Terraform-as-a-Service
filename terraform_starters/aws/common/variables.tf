variable "aws_region" {
  description = "AWS region explicitly provided for this request (default: ap-south-1)."
  type        = string
  default     = "ap-south-1"

  validation {
    condition     = can(regex("^[a-z]{2}-[a-z-]+-[0-9]+$", var.aws_region))
    error_message = "AWS region must follow standard format such as ap-south-1 or us-east-1."
  }
}
