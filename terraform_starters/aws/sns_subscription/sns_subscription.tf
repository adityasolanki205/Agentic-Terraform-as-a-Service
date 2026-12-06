# Amazon SNS Topic Subscription resource template.
# Sourced at runtime to render resource blocks into artifacts/aws/sns_subscription.tf.
resource "aws_sns_topic_subscription" "requested" {
  topic_arn = var.resource_config["topic_arn"]
  protocol  = var.resource_config["protocol"]
  endpoint  = var.resource_config["endpoint"]
}
