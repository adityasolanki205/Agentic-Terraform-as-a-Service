# Amazon S3 bucket resource template.
# Edit bucket name if needed (must be globally unique) and click Plan to provision.
resource "aws_s3_bucket" "taas_starter_s3" {
  bucket        = "taas-starter-s3-solar-dialect-264808"
  force_destroy = false

  tags = {
    Name      = "taas-starter-s3-solar-dialect-264808"
    ManagedBy = "taas"
  }
}
