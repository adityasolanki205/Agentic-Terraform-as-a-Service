# Amazon SNS Topic Subscription resource template.
# Edit topic_arn, protocol, or endpoint as needed and click Plan to provision.
resource "aws_sns_topic_subscription" "taas_starter_sns_sub" {
  topic_arn = "arn:aws:sns:ap-south-1:747332453122:taas-starter-sns-topic"
  protocol  = "email"
  endpoint  = "user@example.com"
}
