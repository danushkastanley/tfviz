# Tested compatibility

tfviz claims compatibility only with what it tests. Other versions may work, but they are not promised.

## Producers

| Producer | Versions tested | Inputs |
| --- | --- | --- |
| Terraform | 1.16.4, 1.17.2 | Plan JSON (format 1.2), state JSON (format 1.0), version-4 `.tfstate` |
| OpenTofu | 1.13.1 | Plan JSON (format 1.2), state JSON (format 1.0), version-4 `.tfstate` |

A weekly job regenerates the fixtures with the newest Terraform and OpenTofu releases and fails if tfviz reads them differently. It checks for drift between releases; it does not add a version to this table.

- **Format versions.** JSON format major version 1 is accepted. A newer minor version is read with a warning (and fails under `--strict`). Any other major version is rejected.
- **Plan sections.** tfviz reads resource changes, drift, output changes (names and actions only), check results, and counts of deferred changes and provider actions. A top-level section it does not know is named in a warning (and fails under `--strict`).
- **Encrypted OpenTofu state.** Export it with `tofu show -json` first.

## Providers

| Provider | Version tested | Coverage |
| --- | --- | --- |
| `hashicorp/aws` | 6.67.0, 6.75.0 | See [support.md](support.md) |

Helper providers such as `random`, `null` and `tls` appear as plain cards with no values; see [support.md](support.md#helper-providers). Resources from any other provider appear with limited detail and no placement.

## Browsers

Reports are tested from `file://` with no network access, in the Playwright 1.63 builds of Chromium, Firefox and WebKit, on macOS and Linux. Branded Chrome, Firefox and Safari are expected to behave the same, but have not yet been verified on separate devices.

## Platforms

Release binaries are built for macOS and Linux, on arm64 and amd64. Windows is planned.

## Fixtures

Every claim above is backed by synthetic fixtures in [testdata](../testdata/README.md). They are regenerated with `make fixtures` and compared against golden reports in CI. Terraform 1.16.4 runs with AWS provider 6.67.0, and Terraform 1.17.2 with 6.75.0; tfviz reads both to the same report.
