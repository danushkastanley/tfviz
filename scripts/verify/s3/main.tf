# Throwaway resources for the live S3 check in docs/releasing.md. Apply in a
# sandbox account, run the checks, then `terraform destroy`. The state object
# uploaded here is a synthetic fixture; never use a real state file.

terraform {
  required_version = ">= 1.6"
  required_providers {
    aws = { source = "hashicorp/aws", version = "~> 6.0" }
  }
}

variable "region" {
  type    = string
  default = "eu-west-1"
}

variable "ci_oidc_provider_arn" {
  description = "ARN of the GitHub Actions OIDC provider in this account."
  type        = string
}

variable "ci_subject" {
  description = "OIDC subject allowed to assume the CI role."
  type        = string
  default     = "repo:danushkastanley/tfviz:ref:refs/heads/main"
}

provider "aws" {
  region = var.region
}

data "aws_caller_identity" "current" {}

resource "aws_kms_key" "state" {
  description             = "tfviz live S3 verification"
  deletion_window_in_days = 7
  enable_key_rotation     = true
}

resource "aws_s3_bucket" "state" {
  bucket_prefix = "tfviz-verify-"
  force_destroy = true
}

resource "aws_s3_bucket_versioning" "state" {
  bucket = aws_s3_bucket.state.id
  versioning_configuration { status = "Enabled" }
}

resource "aws_s3_bucket_public_access_block" "state" {
  bucket                  = aws_s3_bucket.state.id
  block_public_acls       = true
  block_public_policy     = true
  ignore_public_acls      = true
  restrict_public_buckets = true
}

resource "aws_s3_bucket_server_side_encryption_configuration" "state" {
  bucket = aws_s3_bucket.state.id
  rule {
    apply_server_side_encryption_by_default {
      sse_algorithm     = "aws:kms"
      kms_master_key_id = aws_kms_key.state.arn
    }
  }
}

# The first version of the object. The runbook uploads a second one so that
# --s3-version can be tested.
resource "aws_s3_object" "state_v1" {
  bucket     = aws_s3_bucket.state.id
  key        = "verify/terraform.tfstate"
  source     = "${path.module}/../../../testdata/producer/terraform-1.16/state.json"
  depends_on = [aws_s3_bucket_versioning.state, aws_s3_bucket_server_side_encryption_configuration.state]
}

data "aws_iam_policy_document" "read_one_object" {
  statement {
    sid       = "ReadOneStateObject"
    actions   = ["s3:GetObject", "s3:GetObjectVersion"]
    resources = ["${aws_s3_bucket.state.arn}/verify/terraform.tfstate"]
  }
  statement {
    sid       = "DecryptThatObject"
    actions   = ["kms:Decrypt"]
    resources = [aws_kms_key.state.arn]
  }
}

data "aws_iam_policy_document" "ci_trust" {
  statement {
    actions = ["sts:AssumeRoleWithWebIdentity"]
    principals {
      type        = "Federated"
      identifiers = [var.ci_oidc_provider_arn]
    }
    condition {
      test     = "StringEquals"
      variable = "token.actions.githubusercontent.com:aud"
      values   = ["sts.amazonaws.com"]
    }
    condition {
      test     = "StringEquals"
      variable = "token.actions.githubusercontent.com:sub"
      values   = [var.ci_subject]
    }
  }
}

resource "aws_iam_role" "ci" {
  name_prefix        = "tfviz-verify-ci-"
  assume_role_policy = data.aws_iam_policy_document.ci_trust.json
}

resource "aws_iam_role_policy" "ci" {
  role   = aws_iam_role.ci.id
  policy = data.aws_iam_policy_document.read_one_object.json
}

output "state_uri" {
  value = "s3://${aws_s3_bucket.state.id}/${aws_s3_object.state_v1.key}"
}

output "ci_role_arn" {
  value = aws_iam_role.ci.arn
}

output "read_policy_json" {
  description = "Attach to the SSO permission set used for the SSO check."
  value       = data.aws_iam_policy_document.read_one_object.json
}

output "bucket_owner" {
  value = data.aws_caller_identity.current.account_id
}
