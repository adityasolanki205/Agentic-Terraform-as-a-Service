# AWS Glue Data Catalog Database resource template.
# Sourced at runtime to render resource blocks into artifacts/aws/glue_database.tf.
resource "aws_glue_catalog_database" "requested" {
  name        = var.resource_config["database_name"]
  description = "AWS Glue Catalog database managed by TaaS"
}
