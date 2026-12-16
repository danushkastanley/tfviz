# Implementation status

This page tracks progress against [the implementation plan](implementation-plan.md). Each item points to its evidence. Items that need people, accounts or a published release are listed separately and are not counted as done.

## Milestones

| Milestone | State | Notes |
| --- | --- | --- |
| M0: validate design and risky assumptions | Done | Fixtures generated without AWS. Offline `file://` report under a strict CSP. Design reviewed. ELK replaced by a structural layout ([ADR 0001](decisions/0001-structural-architecture-layout.md)) |
| M1: plan-to-report slice | Done | Reader, projection, AWS adapters, graph, report builder and CLI. Golden reports and canary tests |
| M2: state exploration and interaction | Done | State JSON, raw v4 state, module view, collapsible groups, search through collapsed groups, focus with breadcrumbs, change and domain filters, keyboard list, richer MSK associations |
| M3: S3 and AWS authentication | Done, except live verification | Exact-object GetObject through the SDK credential chain, SSO guidance and verified permissions ([s3.md](s3.md)). Tested against a local S3-compatible server |
| M4: coverage, hardening, public alpha | Engineering done and v0.1.0 published; exit test pending | Tier A and B adapters, safe-share, local explorer, fuzzing, performance, release pipeline, notices and docs. Three external engineers have still to complete the workflows unaided |
| M5: v1 after feedback | Not started | Depends on feedback from v0.1.0. Next work is listed in the [enhancement plan](enhancement-plan.md) |

Since v0.1.0, unreleased on `feature/first-minute`: reports open at a readable zoom on the changes; cards can be reached and selected from the keyboard; a resource can be linked to; drift, output changes and failing checks are shown; helper providers are recognised and pass `--strict`; the report schema is 1.1 ([ADR 0004](decisions/0004-report-schema-versioning.md)); Terraform 1.17 with AWS provider 6.75 is in the fixture matrix.

Since M4: official AWS icons through a user-supplied pack (`--icons`, [ADR 0002](decisions/0002-user-supplied-provider-icons.md)). Relationship lines are routed around cards ([ADR 0003](decisions/0003-orthogonal-edge-routing.md)).

## Release checklist (plan §19)

| Criterion | State | Evidence |
| --- | --- | --- |
| Terraform and OpenTofu fixtures cover supported formats, modules, `count`/`for_each`, data sources and references | Done | Two stacks × two producers; nested-module reference test; golden reports |
| Before/after and create/update/delete/replace classifications match; unknown values preserved | Done | Graph and projection tests; golden reports |
| Unknown new IDs use only resolvable evidence | Done | Configuration references only for specific instances; unresolved references reported |
| Multi-subnet services counted once; regional services outside VPCs | Done | Graph placement tests; proxy markers in the interface |
| Unsupported coverage visible; `--strict` predictable | Done | Generic cards, warnings, CLI strict tests |
| Canary secrets absent from reports, JSON and logs | Done | Canaries in marked, unmarked, nested, user-data, environment and opaque values; scanned in every report, stdout and stderr |
| Safe-share removes identifying metadata everywhere | Done | Leak tests over data and visible HTML, plus a browser test |
| Hostile labels, script tags, executable URLs, oversized and deep input handled | Done | Renderer and browser tests; limits; fuzzing |
| Local API unavailable to unrelated origins | Done | Server tests; cross-origin test in three browsers |
| S3 tests: profiles, SSO, workload role, failures, versions, KMS | Partly | Local server and isolated environment cover the request, versions, errors, expired SSO and missing credentials. **A real bucket with an SSO profile and a CI workload role is still to do** |
| Downloaded HTML works from `file://` offline in Chrome, Firefox and Safari | Partly | Tested in Playwright's Chromium, Firefox and WebKit builds. **Branded browsers on separate devices are still to do** |
| No telemetry or remote requests; reduced motion and keyboard paths work | Done | Request logging in e2e; accessibility tests |
| A Jenkins run archives only the report, and it works after the CLI exits | Done on a local controller | [`scripts/verify/jenkins/run.sh`](../scripts/verify/jenkins/run.sh) runs the ci.md step on a throwaway Jenkins LTS controller. Only the report is archived, the canary scan is clean, and the downloaded report works offline after the controller stops. A declarative pipeline on a real controller is still worth a run |
| Bundled licences recorded; releases have checksums | Done | Generated notices with licence allowlists; draft release with checksums, SBOMs and provenance |

## Performance (plan §19)

Budgets are enforced in tests. Go parsing and projection for 500 resources must take under 2 s (`internal/report/build/perf_test.go`). First useful view in the browser must take under 3 s for 500 resources and under 6 s for 2,000 resources (`web/e2e/report.spec.ts`). On 29 Nov 2026, after the canvas restyle (#27), headless Chromium measured 188 ms for 500 resources and 435 ms for 2,000; both reports open with groups collapsed. Firefox and WebKit run the same tests in CI.

## Needs a maintainer or external people

v0.1.0 was published on 29 November 2026. Still open:

- S3 verification against a real test bucket, with SSO and a CI workload role ([releasing.md](releasing.md), [`scripts/verify/s3`](../scripts/verify/s3/main.tf)).
- Branded-browser checks on real devices ([releasing.md](releasing.md)).
- M4 exit: three external engineers complete the workflows without help.
- Deciding when to add Azure and GCP (deferred beyond v1 in the plan).
