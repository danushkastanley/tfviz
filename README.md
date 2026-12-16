# tfviz

Turn Terraform and OpenTofu plans and state into calm, interactive infrastructure diagrams: a single, self-contained HTML file you can open offline or download from CI.

> **Status: early public release (0.x).** Plan reports, state reports (local, raw `.tfstate` or S3), the local explorer and safe-share work end to end for the [supported AWS resource types](docs/support.md), on the [tested Terraform and OpenTofu versions](docs/compatibility.md). Command-line flags and the report format may still change between 0.x minor releases; each release notes any change.

## Principles

- **Local and private.** No account, no hosted service and no telemetry. Local-file workflows run entirely offline.
- **Sanitised by construction.** The renderer only ever receives an approved, projected report model. Raw Terraform attributes, secrets and input variables never reach the HTML.
- **Honest semantics.** State is a recorded snapshot and a plan is a proposal. Relationships show recorded associations, not observed traffic.

## Install

Download a binary for macOS or Linux from [Releases](https://github.com/danushkastanley/tfviz/releases) and verify it as described in [docs/install.md](docs/install.md).

## Usage

```bash
terraform plan -out=tfplan
terraform show -json tfplan | tfviz plan --input - --output infra-report.html
```

Open `infra-report.html` in a browser. It works offline, with no server. You can also explore state through a private local server (`tfviz explore --state terraform.tfstate`), or read state straight from S3. To show official AWS service icons, pass the icon pack you downloaded with `--icons` ([docs/icons.md](docs/icons.md)). See [docs/cli.md](docs/cli.md), [docs/s3.md](docs/s3.md) and [docs/support.md](docs/support.md).

## Feedback

tfviz is early and your feedback shapes what comes next. [Tell us how it worked on your stack](https://github.com/danushkastanley/tfviz/issues/new?template=feedback.yml) or [report a bug](https://github.com/danushkastanley/tfviz/issues/new?template=bug_report.yml). Please never paste real plans, state or identifiers; describe the resource types instead. Report security issues privately ([SECURITY.md](SECURITY.md)).

## Development

Requirements: Go 1.27+, Node 26+, pnpm 12+. Fixture regeneration also needs Terraform and OpenTofu.

```bash
make test     # Go and web checks (builds the web bundle first)
make build    # web bundle plus the Go binary in bin/
make e2e      # renders reports and opens them offline via file:// in three browsers
```

```bash
make build
bin/tfviz plan --input testdata/producer/terraform-1.16/plan.json --output out/report.html
```

See [CONTRIBUTING.md](CONTRIBUTING.md) and [SECURITY.md](SECURITY.md).

## Documentation

- [Installing and verifying releases](docs/install.md)
- [Command line](docs/cli.md)
- [Reading a report](docs/report.md)
- [Using tfviz in CI](docs/ci.md)
- [Reading state from S3](docs/s3.md)
- [Supported resource types](docs/support.md)
- [Tested compatibility](docs/compatibility.md)
- [Security model](docs/security-model.md)
- [Implementation status](docs/status.md)
- [Releasing (maintainers)](docs/releasing.md)

## Licence

Apache-2.0. See [LICENSE](LICENSE).
