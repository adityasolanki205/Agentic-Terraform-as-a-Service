# Amazon S3 bucket resource template.
# Sourced at runtime to render resource blocks into artifacts/aws/s3.tf.
resource "aws_s3_bucket" "requested" {
  bucket        = var.resource_config["bucket_name"]
  force_destroy = false

  tags = {
    Name      = var.resource_config["bucket_name"]
    ManagedBy = "taas"
  }
}
