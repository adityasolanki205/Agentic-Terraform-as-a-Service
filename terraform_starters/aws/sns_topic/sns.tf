# Amazon SNS Topic resource template.
# Sourced at runtime to render resource blocks into artifacts/aws/sns.tf.
resource "aws_sns_topic" "requested" {
  name = var.resource_config["topic_name"]

  tags = {
    Name      = var.resource_config["topic_name"]
    ManagedBy = "taas"
  }
}
