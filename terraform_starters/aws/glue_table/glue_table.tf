# AWS Glue Data Catalog Table resource template.
# Sourced at runtime to render resource blocks into artifacts/aws/glue_table.tf.
resource "aws_glue_catalog_table" "requested" {
  name          = var.resource_config["table_name"]
  database_name = var.resource_config["database_name"]
  table_type    = "EXTERNAL_TABLE"
}
