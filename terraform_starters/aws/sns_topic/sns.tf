# Amazon SNS Topic resource template.
# Edit values if needed and click Plan to provision.
resource "aws_sns_topic" "taas_starter_sns" {
  name = "taas-starter-sns-topic"

  tags = {
    Name      = "taas-starter-sns-topic"
    ManagedBy = "taas"
  }
}
