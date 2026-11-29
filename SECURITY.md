# Security policy

tfviz reads Terraform/OpenTofu plans and state, which can contain plaintext secrets. Preventing disclosure is a core product requirement, not an optional hardening step.

## Reporting a vulnerability

Please report suspected vulnerabilities privately through [GitHub security advisories](https://github.com/danushkastanley/tfviz/security/advisories/new). Do not open a public issue.

Include the tfviz version, the command you ran and a minimal synthetic input that reproduces the problem. **Never send real plans, state files or secrets.**

## Scope

These are in scope:

- Secret or sensitive values appearing in generated reports, logs, errors or the local explorer.
- Script injection or unsafe rendering of labels in the HTML report.
- Local explorer access from other browser origins.
- Unbounded resource use from crafted inputs.

## How tfviz protects data

See [docs/security-model.md](docs/security-model.md) for the trust boundaries, controls and known limits.

## Verifying releases

Release archives come with SHA-256 checksums, SBOMs and GitHub build provenance. See [docs/install.md](docs/install.md).

## Supported versions

tfviz is in early 0.x releases. Security fixes go into the latest release only; upgrade to receive them.
