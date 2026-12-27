# AWS Glue Data Catalog Database resource template.
# Edit values if needed and click Plan to provision.
resource "aws_glue_catalog_database" "taas_starter_glue_db" {
  name        = "taas_starter_glue_db"
  description = "AWS Glue Catalog database managed by TaaS"
}
