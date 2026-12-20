resource "aws_security_group" "application" {
  name        = "${var.name}-application"
  description = "Restricted CollabSpace application access"
  vpc_id      = var.vpc_id

  tags = merge(var.tags, {
    Name = "${var.name}-application-sg"
  })
}

resource "aws_vpc_security_group_ingress_rule" "ssh" {
  for_each = var.admin_cidrs

  security_group_id = aws_security_group.application.id
  description       = "Restricted administrative SSH"
  cidr_ipv4         = each.value
  from_port         = 22
  to_port           = 22
  ip_protocol       = "tcp"
}

resource "aws_vpc_security_group_ingress_rule" "http" {
  security_group_id = aws_security_group.application.id
  description       = "HTTP redirect and ACME validation"
  cidr_ipv4         = "0.0.0.0/0"
  from_port         = 80
  to_port           = 80
  ip_protocol       = "tcp"
}

resource "aws_vpc_security_group_ingress_rule" "https" {
  for_each = var.allowed_cidrs

  security_group_id = aws_security_group.application.id
  description       = "Authorized HTTPS and WSS clients"
  cidr_ipv4         = each.value
  from_port         = 443
  to_port           = 443
  ip_protocol       = "tcp"
}

resource "aws_vpc_security_group_egress_rule" "outbound" {
  security_group_id = aws_security_group.application.id
  description       = "Outbound connectivity for bootstrap and updates"
  cidr_ipv4         = "0.0.0.0/0"
  ip_protocol       = "-1"
}
