# Releasing tfviz

This is the maintainer runbook for a public release. Tags `v*.*.*` build a **draft** release (`.github/workflows/release.yml`); nothing is published until a maintainer reviews and publishes the draft.

## 1. Live verification

These checks need real accounts or devices, so CI cannot run them. Record the outcome in [status.md](status.md).

### S3 with SSO and a CI workload role

Use a sandbox account. [`scripts/verify/s3/main.tf`](../scripts/verify/s3/main.tf) creates a private, versioned, KMS-encrypted bucket holding the synthetic fixture state, plus a GitHub Actions role that can read only that object.

```bash
cd scripts/verify/s3
terraform init
terraform apply -var ci_oidc_provider_arn=arn:aws:iam::<account>:oidc-provider/token.actions.githubusercontent.com
uri=$(terraform output -raw state_uri); owner=$(terraform output -raw bucket_owner)
```

Attach `read_policy_json` to a test SSO permission set, then check:

| Check | Command | Expect |
| --- | --- | --- |
| SSO profile | `tfviz state --input "$uri" --aws-profile <sso> --aws-region eu-west-1 --expected-bucket-owner "$owner" --output out/s3.html` | Report written |
| Expired SSO | `aws sso logout`, then repeat | Exact `aws sso login --profile …` hint; no browser opened |
| Object version | `aws s3 cp ../../../testdata/producer/opentofu-1.13/state.json "$uri"`; list versions; repeat with `--s3-version <first>` | Report from the first version |
| Wrong owner | Repeat with `--expected-bucket-owner 000000000000` | Access denied, clear message |
| No permission | A profile without the policy | Access denied message that mentions `s3:ListBucket` |
| CI role | A workflow with `aws-actions/configure-aws-credentials` assuming `ci_role_arn` and running `tfviz state --input "$uri"` | Report written; CloudTrail shows only `GetObject` and `kms:Decrypt` |

Then run `terraform destroy`.

### Jenkins

```bash
scripts/verify/jenkins/run.sh
```

This starts a throwaway Jenkins controller in Docker, runs the shell step from [ci.md](ci.md), and checks that only `artefacts/infra-report.html` is archived and that it contains no canaries. Open the downloaded report from `out/` once the controller has stopped. The harness uses a core freestyle job because it needs no plugins. If you can, also run the declarative pipeline from ci.md on a real controller.

### Branded browsers on real devices

Generate the sample, safe-share and 2,000-resource reports (`make e2e` leaves them in `web/test-results/e2e-reports/`), copy them to each device, turn networking off, and open them from disk in current Chrome, Firefox and Safari. Check:

- The diagram renders, and search, focus, the inspector and collapse and expand all work.
- Light and dark themes follow the system setting, and reduced motion is respected.
- The developer tools network tab shows no requests other than the file, and the console shows no CSP errors.

## 2. Prepare

- `make test`, `make e2e` and `make notices` pass on `main`, and CI is green.
- The README status, [install.md](install.md) version example and [compatibility.md](compatibility.md) match what was tested.
- Any CLI flag or `report.v1` change since the last release is listed for the release notes.

## 3. Tag and publish

Only the maintainer pushes tags.

```bash
git switch main && git pull --ff-only
git tag -a v0.1.0 -m "tfviz v0.1.0"
git push origin v0.1.0
```

When the workflow finishes, open the draft release and check:

- There are four archives (macOS and Linux, amd64 and arm64), a checksum file and SBOMs.
- `gh attestation verify` passes for one archive (see [install.md](install.md)).
- A downloaded binary prints the expected `tfviz version` and renders the fixture plan.
- The notes read well, including the install and feedback footer.

Then publish the draft.

## 4. After release: feedback and patches

Feedback arrives through the issue templates (**Feedback** and **Bug report**), which the README and release notes link to. Ask people you invite to use them rather than sending plans privately.

- Triage new issues within a couple of days, and label them `bug`, `feedback` or `coverage`.
- Ship a patch release (`v0.1.1`) as soon as a correctness, security or crash fix lands. Don't wait to batch them.
- Put coverage requests and UX changes into the next minor release (`v0.2.0`), ordered by how many people asked.
- A security report follows [SECURITY.md](../SECURITY.md): fix it privately, release, then publish the advisory.
