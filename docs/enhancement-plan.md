# tfviz enhancement plan

**Prepared:** 16 December 2026
**Status:** Proposed. Nothing in this document has been implemented.
**Baseline:** v0.1.0 (`origin/main` at `54e91ac`), website repository `tfviz-web` at `2f1f1c9`.

This plan follows [implementation-plan.md](implementation-plan.md) and does not replace it. It covers what to do after the first public release.

## 1. Summary

The engineering is in good shape. The gap is reach.

- v0.1.0 does what the original plan promised for AWS, and the checks pass.
- Nobody outside the project is using it yet: 0 stars, 1 fork, no issues, and 1 to 3 downloads per release asset. The M4 exit test (three external engineers finish the workflows unaided) is still open.
- The market has room. Most open-source plan visualisers are dormant or archived. One active rival, TerraVision, is moving quickly and now covers three clouds.
- tfviz already does the thing users ask for most: it reads an existing plan JSON and needs no Terraform, credentials or runtime.

Recommended order:

1. **Fix the first minute** (section 5, phase 1). The diagram opens too small to read, and real stacks trip `--strict`.
2. **Put the report where reviews happen** (phase 2). A Markdown summary, a GitHub Action, GitLab and Atlantis recipes, a Homebrew tap and a container image.
3. **Launch properly** (section 6). The README has no screenshot and the repository has no description or topics.
4. **Deepen review value** (phase 3). Blast radius, Terragrunt and multi-plan reports, image export, more AWS types.
5. **Add a second cloud** (phase 4), chosen by feedback.

Five decisions need your call. They are listed in section 7.

## 2. How this was researched

What was run or read in this session:

- `go vet ./...` and `go test ./...` on the local checkout: all packages pass.
- `make build` on a clean export of `origin/main`, then plan, state and safe-share reports generated from the fixtures and opened in a browser at 1440 × 900 in light and dark themes.
- A trivial plan made with the installed Terraform 1.17.2 and OpenTofu 1.13.11, then read by tfviz.
- A full read of the Go packages, the web application, the schema, the release pipeline and the docs.
- The website repository at its remote head, and the live site at tfviz.com.
- Web research on 18 competing tools, their issue trackers, distribution channels and past launches. Sources are in section 9.

What could not be checked is listed in section 10.

Two housekeeping notes. The local `tfviz` checkout is 3 commits behind `origin/main`, and the local `tfviz-web` checkout is 1 commit behind. Neither was changed. All findings below are against the remotes.

## 3. Where tfviz stands

### Strengths, confirmed

- **Input model.** Plan JSON, state JSON, raw version-4 state and S3. No Terraform run, no credentials for local files.
- **Privacy.** Allowlisted fields, sensitivity markers with no payload, canary tests, and a pseudonymised `--safe-share` export. No competitor reviewed documents an equivalent.
- **Artefact.** One HTML file of about 540 KB under a hash-based CSP, with a no-JavaScript summary.
- **Semantics.** Before, After and Changes views, replacement order, per-field before and after values, moved and imported annotations.
- **Code health.** No hand-written file over 400 lines, no TODO or skipped tests, fuzzing, performance budgets, SBOMs and build provenance.
- **Licence and packaging.** Apache-2.0 and a single Go binary. The strongest active rival is AGPL and needs Python, Graphviz and Terraform.
- **Compatibility today.** Terraform 1.17.2 still emits plan format 1.2 and v0.1.0 reads it without a warning.

### Gaps, confirmed

Product and interface:

| # | Finding | Evidence |
| --- | --- | --- |
| G1 | A 39-resource plan opens at 43% zoom on a 1440 × 900 screen. Card text is unreadable until you zoom or select. | Seen in the browser. `Canvas.tsx:88-89` fits the whole diagram with 5% padding |
| G2 | The canvas toolbar covers cards in the module view. | Seen in the browser |
| G3 | The module view is an alphabetical grid with no layout of its own. | ADR 0001:43 |
| G4 | Canvas cards and lines cannot be reached by keyboard. Only the resource list can. | `Canvas.tsx:96-99` |
| G5 | No deep link to a resource, no image or print export, no Escape to deselect, no shortcut help. | Code search |
| G6 | Clicking a card on the canvas does not refit the view. Selecting from the list does. | `Canvas.tsx:48-58` |

Plan interpretation:

| # | Finding | Evidence |
| --- | --- | --- |
| G7 | `resource_drift`, `output_changes`, `checks`, `deferred_changes`, `action_invocations` and `applyable` are ignored without a warning. | `internal/input/plan.go:12-20` |
| G8 | The `forgotten` annotation and the `limit_reached` warning are defined but never emitted. | `model/resource.go:94`, `model/report.go:142` |
| G9 | Any resource from a non-AWS provider is a generic card, and `--strict` then fails. A stack with one `terraform_data` resource exits 2 under `--strict`. | Run in this session |
| G10 | No IAM, VPC endpoints, peering, transit gateway, Route 53, CloudFront, API Gateway or Lambda event sources. | `internal/provider/aws` |

Outputs and distribution:

| # | Finding | Evidence |
| --- | --- | --- |
| G11 | HTML is the only output. No Markdown or JSON summary, and no exit code tied to change type. | `internal/cli/report.go:168-191` |
| G12 | Install is a manual tarball download for macOS and Linux. No Homebrew, container image, Windows build, GitHub Action or pre-commit hook. | `.goreleaser.yaml`, `docs/install.md` |
| G13 | The CI guide stops at "upload the artefact". It has no pull request summary, no GitLab merge request link and no Atlantis recipe. | `docs/ci.md` |
| G14 | The tested matrix is Terraform 1.16.4 and AWS provider 6.67.0. Current releases are Terraform 1.17.3 and AWS provider 6.75.0. | `docs/compatibility.md` |

Architecture:

| # | Finding | Evidence |
| --- | --- | --- |
| G15 | AWS is wired into `graph`, `safeshare`, `cli` and the group kinds in the schema. There is no provider interface. | `graph/graph.go:18,49`, `placement.go:109-125`, `classify.go:47-56`, `locate.go:69-80`, `safeshare.go:146-149` |
| G16 | The schema pins `schema_version` to `1.0` and forbids extra properties on all 19 objects. Any new field needs a version decision. | `schema/report.v1.schema.json` |
| G17 | CI runs on Ubuntu only, without the race detector or `govulncheck`. | `.github/workflows/ci.yml` |

Docs and presentation:

| # | Finding | Evidence |
| --- | --- | --- |
| G18 | `docs/status.md` still lists "Publishing the first release" as outstanding and M4 as "alpha pending". | `status.md:13,43` on `origin/main` |
| G19 | The README has no screenshot or demo link above the fold. | `README.md` on `origin/main` |
| G20 | The GitHub repository has no description and no topics. | `gh repo view` |
| G21 | The website says "Attach it to a pull request". GitHub may not accept `.html` attachments on pull requests. | Site copy; not verified, see section 10 |

## 4. Market findings

### Landscape

| Tool | State on 16 Dec 2026 | Input | Output | Clouds | Licence |
| --- | --- | --- | --- | --- | --- |
| Rover | Dormant. Last release July 2022. 3,354 stars | Runs plan, or plan JSON | Local web UI, zip, SVG | Any | MIT |
| TerraVision | Very active. v0.56.4, November 2026. 1,713 stars | HCL (runs plan) | PNG, SVG, draw.io, single-file HTML | AWS, Azure, GCP | AGPL-3.0 |
| Inframap | Maintained. v0.8.1, April 2026. 2,089 stars | State, HCL. No plans | DOT, then PNG or SVG | AWS, GCP, Azure, OpenStack | MIT |
| Blast Radius | Dead since 2019. 2,197 stars | HCL | Local d3 server | Any | MIT |
| terraform-visual | Stale since 2020. 679 stars | Plan JSON | HTML folder | Any | MIT |
| Pluralith | Dormant since March 2023 | Runs plan | PR comment, PDF | AWS, Azure, GCP | MPL-2.0 CLI |
| Terramaid | Archived July 2026 | HCL | Mermaid | Any | Apache-2.0 |
| tf-summarize | Maintained. 748 stars | Plan JSON | Table, tree, Markdown, HTML | Any | MIT |
| tfcmt, tfplan2md | Maintained | Plan | Pull request Markdown | Any | Mixed |

Commercial tools (Brainboard, Cloudcraft, Hava, Lucidscale, Cloudviz) draw from live cloud accounts or designer files. None of those reviewed imports a plan and shows proposed changes. Holori imports Terraform files and offers pull request diagrams.

Platforms: Atlantis posts text plans only and exposes the plan JSON to custom steps as `$SHOWFILE`. HCP Terraform's graph explorer covers current inventory and is in limited availability. Terraform 1.16 added `terraform graph -format=mermaid`.

### What users ask for

Counts are thumbs-up reactions on public issues, read on 16 December 2026.

| Request | Strength | tfviz today |
| --- | --- | --- |
| Read an existing plan JSON without running Terraform | Strong (rover#20: 29) | Done |
| Keep working on new Terraform and OpenTofu versions | Strong (blast-radius#99: 25, #68: 22) | Works on 1.17, but untested and unclaimed (G14) |
| Terragrunt | Strong (rover#21: 16; terravision#114: 9 and 21 comments) | One plan per report only |
| Readable large graphs: collapse, clusters, search | Moderate, most widespread | Done, apart from G1 |
| Scoped graph or blast radius | Moderate (terraform#17290: 59) | One hop only |
| Mermaid, PNG or SVG export | Moderate (terraform#30519: 56; rover#46: 5) | Missing |
| Plan summary with destructive changes surfaced | Moderate (terraform#33935: 25) | In the report only (G11) |
| Azure and GCP | Moderate (terravision#104: 8) | Missing |
| HCP Terraform or remote state | Moderate (rover#34: 7) | S3 only |
| A link from the pull request to the rendered report | Moderate (terraform-visual#1: 20 comments) | Missing (G13) |
| Homebrew install | Asked for directly (Terramaid#17, tf-summarize#4) | Missing |
| IAM relationships | Weak (inframap#11: 2) | Missing |
| Windows, Docker | Weak | Missing |
| Drift, cost | No evidence found | Out of scope |

### Position

tfviz can own this: **a maintained, permissively licensed, single-binary tool that turns an existing plan into a private, offline architecture review.** Five of the nine open-source tools above are dormant, dead or archived. The summarisers are text only. The platforms show inventory, not proposed changes.

The risk is TerraVision. It already ships single-file HTML, three clouds, draw.io export, a GitHub Action and an MCP server. An issue opened on 14 December 2026 proposes state import with secrets redacted. Its weak points are the AGPL licence, the Python, Graphviz and Terraform prerequisites, and the fact that it runs the plan itself.

### Name

The name `tfviz` is contested:

- `rlaehdals/tfviz` is a Go CLI with the same binary name that turns plan JSON into HTML. MIT, 31 stars, last pushed April 2026.
- `steeve85/tfviz` is an older Go AWS visualiser. 34 stars, last pushed 2020.
- The `tfviz` GitHub organisation is taken and has its own `tfviz/tfviz` repository.
- PyPI `tfviz` is an unrelated TensorFlow package.
- Free on 16 December: npm, Homebrew core, crates.io, Docker Hub, AUR and Snap. You hold tfviz.com.

The original plan called the name "a placeholder pending repository and naming checks". That check is now done and needs a decision (section 7).

## 5. Enhancement plan

Sizes: **S** is up to a day, **M** is two to four days, **L** is a week or more. They are estimates for a solo builder, not promises.

Every item keeps the repository rules: only the sanitised model goes downstream, sensitivity wins, canaries cover every new output, reports stay offline, and output stays deterministic.

### Phase 0: housekeeping (S overall)

| Item | What | Done when |
| --- | --- | --- |
| 0.1 | Update `docs/status.md` for the published release (G18). | The page matches the release list |
| 0.2 | Set the repository description and topics (G20). | Shown on GitHub. Needs your go-ahead, as it changes a public page |
| 0.3 | Add a Terraform 1.17 and AWS provider 6.75 fixture set (G14). | `make fixtures` covers it and `compatibility.md` lists it |
| 0.4 | Add a scheduled CI job that regenerates fixtures with the latest Terraform and OpenTofu and fails on a golden diff. | A new producer release shows up as a failed scheduled run within a week |
| 0.5 | Add `govulncheck`, `-race` and a macOS runner to CI (G17). `govulncheck` is a new tool and needs your agreement. | CI is green with them |
| 0.6 | Check the "attach it to a pull request" claim and reword it if GitHub rejects `.html` (G21). | The site says only what works |

### Phase 1: fix the first minute (v0.1.x)

| Item | What | Why | Size |
| --- | --- | --- | --- |
| 1.1 | Open at a readable zoom. For plans, frame the changed resources and their groups. For state, frame the first container at a minimum zoom of about 70%. Keep "Fit" for the whole diagram. | G1. This is the first thing every new user sees | M |
| 1.2 | Keep the toolbar clear of cards, and refit when a canvas card is clicked. | G2, G6 | S |
| 1.3 | Treat utility providers as known: `terraform_data`, `null_resource`, `random_*`, `time_*`, `tls_*`, `local_*`. Give them a quiet "Supporting resources" group with no field values, and let `--strict` pass them. | G9. Most real stacks contain them, so `--strict` is unusable in CI today | M |
| 1.4 | Read the ignored plan sections. Show drift as its own category, list output changes by name and action only, show failed checks, and mark a plan that is not applyable. Warn on any top-level key the reader does not know. | G7, G8. An honest report should not drop what the producer said | L |
| 1.5 | Emit the `forgotten` annotation and the `limit_reached` warning, or remove them. | G8 | S |
| 1.6 | Keyboard access on the canvas: focusable cards, Escape to deselect, a live region for selection, and a shortcut list. Add axe checks to the e2e suite. axe-core is a new dev dependency and needs your agreement. | G4, G5 | M |
| 1.7 | Deep links: put the selected resource, structure and view in the URL fragment. Use opaque IDs, never addresses. | G5. Lets a reviewer say "look at this one" | S |
| 1.8 | Schema policy: write an ADR for additive `report.v1` changes (G16). Keep extra properties forbidden, as that is a security guard. | Items 1.3 and 1.4 add fields | S |

Output values from `output_changes` must never be exported. Names and actions only, and sensitive outputs follow the existing rules.

### Phase 2: put the report where reviews happen (v0.2)

| Item | What | Why | Size |
| --- | --- | --- | --- |
| 2.1 | `--summary <file.md>`: a Markdown summary built from the sanitised model. Counts, then destroyed and replaced resources first, then the rest, with a size cap. Works with `--safe-share`. Canary tests cover it. | G11. Job summaries and pull request comments take Markdown only | M |
| 2.2 | A GitHub Action in its own repository: download a pinned release, verify the checksum, run the report, write the job summary and upload the HTML. | G12, G13. The high-volume tools all ship a first-party action | M |
| 2.3 | Test whether a report uploaded with `upload-artifact` and `archive: false` runs in GitHub's viewer. Document the result either way. | A one-click report from a pull request would be the best demo there is. Not verified yet | S |
| 2.4 | CI guide additions: a sticky pull request comment recipe, GitLab `artifacts:expose_as`, and an Atlantis custom workflow using `$SHOWFILE`. | G13 | S |
| 2.5 | A Homebrew tap, published by GoReleaser as a cask. | Asked for directly on two rival projects. homebrew-core needs 225 stars for an author-submitted formula, so a tap comes first | S |
| 2.6 | A container image on GHCR, built by GoReleaser, with provenance. | CI users on container runners | S |
| 2.7 | Windows builds, after testing file permissions and `explore --open`. | G12. Demand evidence is weak, so this is last in the phase | M |
| 2.8 | Opt-in `--exit-code-on destroy,replace`. | Moderate demand for surfacing destructive changes. Changes a rule in the original plan, so it needs your decision | S |

Items 2.2, 2.5 and 2.6 publish outside this repository. Each needs your explicit approval when the time comes.

### Phase 3: deepen review value (v0.3)

| Item | What | Why | Size |
| --- | --- | --- | --- |
| 3.1 | Blast radius: from a selected resource, highlight everything that depends on it across more than one hop, with a count. Use recorded relationships only and label it as such. | Moderate demand (terraform#17290) | M |
| 3.2 | Risk-first ordering: a "Needs attention" list for destroy-first replacements, destroyed data stores and security group openings. Rules are fixed and documented, not heuristic scores. | Moderate demand (terraform#33935) | M |
| 3.3 | Several plans in one report: `--input` repeated, one section per unit, for Terragrunt and monorepos. The original plan deferred cross-state merging, so start with side-by-side units and no cross-unit lines. Needs an ADR. | Strong demand for Terragrunt | L |
| 3.4 | Image export: SVG of the current view from the report, and a print stylesheet. No network, no new runtime dependency if possible. | Moderate demand. Listed as the next increment in the original plan | M |
| 3.5 | AWS coverage by demand. Suggested first: IAM roles and attachments as reference cards with policies withheld, VPC endpoints, Lambda event sources, Route 53, API Gateway, CloudFront. | G10. Order by what alpha users report as generic cards | L |
| 3.6 | A layout for the module view. | G3 | M |
| 3.7 | Lane nudging so lines that share a lane do not overlap. | ADR 0003:31 | M |

### Phase 4: beyond AWS (v0.4 and later)

| Item | What | Why | Size |
| --- | --- | --- | --- |
| 4.1 | Extract a provider interface from the coupling points in G15, with AWS as the first implementation and no behaviour change. | Needed before any second provider | L |
| 4.2 | A second provider, tier A only: networking, compute, one database and one queue. | Moderate demand. Azure or GCP by feedback | L |
| 4.3 | State from HCP Terraform and other remote backends, read-only. | Moderate demand (rover#34) | M |

Do item 4.1 only when 4.2 is about to start. The abstraction is not needed today.

### Not recommended now

- **Drift scanning and cost.** No demand found in seven visualiser trackers, and both need live cloud access, which breaks the offline promise.
- **A hosted service or accounts.** Against the product promise.
- **draw.io export.** No issue found asking for it.
- **An MCP server or AI summaries.** Two rivals have them. No demand evidence was found, and it adds a disclosure surface. Watch, do not build.

## 6. Launch and adoption

The research says what worked for comparable tools:

1. **Show the product in the README.** k9s and Rover launched on a screenshot and a one-line command. Add one light and one dark screenshot and a link to the live demo (G19).
2. **Lead with one sentence.** Infracost's launch scored 190 points on a one-line pull request pitch. For tfviz: "See your Terraform plan as an architecture diagram, offline, with secrets left out."
3. **Keep the live demo one click away.** Holori's launch was marked down for a login wall. tfviz already has four open demo reports.
4. **Do not rely on Hacker News.** No Terraform visualiser has passed about 40 points there. Treat it as one channel.
5. **Get listed.** `awesome-tf` (6,693 stars) and `awesome-opentofu` both list rivals.
6. **Finish the M4 exit test.** Three external engineers, unaided. Their generic-card reports should set the order of item 3.5.

Suggested sequence: phase 0 and phase 1, then items 2.1 to 2.5, then launch. Launching before item 1.1 means first-time users see an unreadable diagram.

Posting to lists, forums or newsletters is yours to do or approve each time.

## 7. Decisions needed

1. **Name.** Keep `tfviz`, or rename before adoption grows? Renaming costs a domain, a module path and the site. Keeping it means sharing a binary name with `rlaehdals/tfviz` and never owning the GitHub organisation or PyPI name. My recommendation: decide before the launch in section 6, and rename only if you plan package-manager distribution beyond a tap.
2. **Exit codes.** Should an opt-in flag make destructive changes fail a pipeline (item 2.8)? The original plan says a change is a successful report. My recommendation: yes, opt-in only.
3. **Schema versioning.** Additive fields under `1.x` with extra properties still forbidden (item 1.8)? My recommendation: yes, recorded in an ADR.
4. **New tools.** Approve `govulncheck` in CI and axe-core as a dev dependency (items 0.5 and 1.6)?
5. **Second cloud.** Azure or GCP, and when (phase 4)? My recommendation: wait for feedback and do not start before phase 2 ships.

## 8. Risks and trade-offs

- **More outputs, more disclosure surface.** The Markdown summary, deep links and SVG export each need the same canary and safe-share tests as the HTML.
- **Coverage is a treadmill.** AWS provider releases arrive weekly. Item 0.4 turns silent drift into a visible failure.
- **Solo maintenance.** Phases 2 and 3 add a second repository, a tap and an image. Each one is small, and each one is another thing to release.
- **Second cloud cost.** A provider interface plus tier A adapters is weeks of work with moderate demand evidence.
- **TerraVision's pace.** If it adds sanitised state import, the privacy lead narrows. The lasting differences are the licence, the single binary and reading plans without running Terraform.

## 9. Sources

Competitors and versions:

- Rover: https://github.com/im2nguyen/rover
- TerraVision: https://github.com/patrickchugh/terravision
- Inframap: https://github.com/cycloidio/inframap
- Blast Radius: https://github.com/28mm/blast-radius
- terraform-visual: https://github.com/hieven/terraform-visual
- Pluralith CLI: https://github.com/Pluralith/pluralith-cli
- Terramaid: https://github.com/RoseSecurity/Terramaid
- tf-summarize: https://github.com/dineshba/tf-summarize
- tfcmt: https://github.com/suzuki-shunsuke/tfcmt
- tfplan2md: https://github.com/oocx/tfplan2md
- Terraform releases: https://github.com/hashicorp/terraform/releases
- OpenTofu releases: https://github.com/opentofu/opentofu/releases
- AWS provider releases: https://github.com/hashicorp/terraform-provider-aws/releases
- Atlantis custom workflows: https://www.runatlantis.io/docs/custom-workflows
- HCP Terraform graph explorer: https://developer.hashicorp.com/hcp/docs/infragraph/view/explorer

Demand:

- https://github.com/im2nguyen/rover/issues/20, /21, /34, /46
- https://github.com/28mm/blast-radius/issues/99, /68
- https://github.com/patrickchugh/terravision/issues/114, /104, /316
- https://github.com/hashicorp/terraform/issues/17290, /30519, /33935
- https://github.com/hieven/terraform-visual/issues/1
- https://github.com/RoseSecurity/Terramaid/issues/17
- https://github.com/dineshba/tf-summarize/issues/4

Distribution:

- Homebrew acceptance policy: https://docs.brew.sh/Package-Acceptance-Policy
- GoReleaser casks: https://goreleaser.com/customization/homebrew_casks/
- Non-zipped artefacts: https://github.blog/changelog/2026-02-26-github-actions-now-supports-uploading-and-downloading-non-zipped-artifacts/
- Job summaries: https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-commands
- GitLab `expose_as`: https://docs.gitlab.com/ci/yaml/#artifactsexpose_as
- Sticky comments: https://github.com/marocchino/sticky-pull-request-comment

Launches:

- Infracost: https://news.ycombinator.com/item?id=26064588
- k9s: https://news.ycombinator.com/item?id=23364208
- Rover: https://news.ycombinator.com/item?id=28766080
- Holori: https://news.ycombinator.com/item?id=38473525
- TerraVision: https://news.ycombinator.com/item?id=46670579
- awesome-tf: https://github.com/shuaibiyy/awesome-tf
- awesome-opentofu: https://github.com/virtualroot/awesome-opentofu

Name collisions:

- https://github.com/rlaehdals/tfviz
- https://github.com/steeve85/tfviz
- https://github.com/tfviz
- https://pypi.org/project/tfviz/

## 10. Not verified

- **Reddit.** r/Terraform and r/devops could not be read, so no claim here rests on them.
- **GitHub's unzipped artefact viewer.** Whether it runs the report's inline scripts is unknown (item 2.3).
- **HTML attachments on pull requests.** Not tested (item 0.6).
- **Web checks.** `make test` and `make e2e` were not run in this session. The web bundle built cleanly and the Go suite passed.
- **Real stacks.** Every observation uses the synthetic fixtures. Behaviour on a real estate is untested by me.
- **`deferred_changes` and `action_invocations`.** The Terraform 1.17 JSON format page lists neither, so their current shape needs checking before item 1.4.
- **Pluralith's status** as a company, and the cause of Terramaid's low star count.
- **Terraform Weekly** as a launch channel.
- **Stars and reaction counts** were read through subagents from the GitHub API on 16 December 2026 and were not re-checked by hand.
