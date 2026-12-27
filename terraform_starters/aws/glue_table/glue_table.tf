# AWS Glue Data Catalog Table resource template.
# Edit values if needed and click Plan to provision.
resource "aws_glue_catalog_table" "taas_starter_glue_table" {
  name          = "taas_starter_glue_table"
  database_name = "taas_starter_glue_db"
  table_type    = "EXTERNAL_TABLE"
}
