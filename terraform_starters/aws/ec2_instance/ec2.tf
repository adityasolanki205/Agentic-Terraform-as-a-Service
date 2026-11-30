# AWS EC2 instance resource template (Amazon Linux 2023).
# Sourced at runtime to render resource blocks into artifacts/aws/ec2.tf.
resource "aws_instance" "requested" {
  ami                         = data.aws_ami.al2023.id
  instance_type               = lookup(var.resource_config, "instance_type", "t3.micro")

  tags = {
    Name      = var.resource_config["instance_name"]
    ManagedBy = "taas"
  }
}
