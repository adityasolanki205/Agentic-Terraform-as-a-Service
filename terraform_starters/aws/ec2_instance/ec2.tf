# AWS EC2 instance resource template (Amazon Linux 2023).
# Edit values if needed and click Plan to provision.
resource "aws_instance" "taas_starter_ec2" {
  ami                         = data.aws_ami.al2023.id
  instance_type               = "t3.micro"
  associate_public_ip_address = false

  tags = {
    Name      = "taas-starter-ec2"
    ManagedBy = "taas"
  }
}
