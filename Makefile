SHELL := /bin/bash
.SHELLFLAGS := -euo pipefail -c

GO ?= go
# Extra flags for `go test`; CI passes -race.
GOTESTFLAGS ?=

.PHONY: test build go-test fmt-check web web-install web-test e2e fixtures fixtures-terraform-1.16 fixtures-terraform-1.17 fixtures-opentofu-1.13 fixtures-latest notices snapshot

test: web-test go-test

build: web
	$(GO) build -trimpath -o bin/tfviz ./cmd/tfviz

go-test: web fmt-check
	$(GO) vet ./...
	$(GO) test $(GOTESTFLAGS) ./...

fmt-check:
	@unformatted=$$(gofmt -l $$($(GO) list -f '{{.Dir}}' ./... 2>/dev/null) </dev/null); \
	if [ -n "$$unformatted" ]; then echo "gofmt needed:"; echo "$$unformatted"; exit 1; fi

# Builds the interface bundle and places it where the Go renderer embeds it.
web: web-install
	pnpm --dir web run build
	mkdir -p internal/report/html/dist
	cp web/dist/tfviz.js web/dist/tfviz.css web/dist/THIRD_PARTY_NOTICES.txt internal/report/html/dist/

web-install:
	pnpm --dir web install --frozen-lockfile

web-test: web-install
	pnpm --dir web run schema:check
	pnpm --dir web run typecheck
	pnpm --dir web run lint
	pnpm --dir web run test

# Regenerates THIRD_PARTY_NOTICES.md for the binary and embedded web bundle.
notices: web
	$(GO) run ./scripts/notices

# Builds release archives locally without publishing anything.
snapshot: web
	goreleaser release --snapshot --clean --skip=sbom

# Opens generated reports over file:// in Chromium, Firefox and WebKit.
# First run: pnpm --dir web exec playwright install chromium firefox webkit
e2e: web
	pnpm --dir web run e2e

# Regenerates producer JSON for the synthetic stacks. Each set needs its own
# producer release on PATH and refuses any other, so run the target that
# matches what is installed. Only `init` touches the network (provider
# download); no AWS calls are made.
PLATFORM := -stack testdata/stacks/aws-platform

fixtures: fixtures-terraform-1.16 fixtures-terraform-1.17 fixtures-opentofu-1.13

fixtures-terraform-1.16:
	$(GO) run ./scripts/fixturegen -tool terraform -require 1.16 -out testdata/producer/terraform-1.16
	$(GO) run ./scripts/fixturegen -tool terraform -require 1.16 $(PLATFORM) -out testdata/producer/terraform-1.16-platform

# The newer set also moves the AWS provider forward, from the stacks' pin.
fixtures-terraform-1.17:
	$(GO) run ./scripts/fixturegen -tool terraform -require 1.17 -aws 6.75.0 -out testdata/producer/terraform-1.17
	$(GO) run ./scripts/fixturegen -tool terraform -require 1.17 -aws 6.75.0 $(PLATFORM) -out testdata/producer/terraform-1.17-platform

# Regenerates both stacks with whichever terraform and tofu are on PATH, into
# .cache/latest, and checks that tfviz reads them to the recorded golden
# reports. Nothing under testdata changes. The scheduled workflow runs this
# against the newest releases.
fixtures-latest:
	$(GO) run ./scripts/fixturegen -tool terraform -out .cache/latest/terraform
	$(GO) run ./scripts/fixturegen -tool terraform $(PLATFORM) -out .cache/latest/terraform-platform
	$(GO) run ./scripts/fixturegen -tool tofu -out .cache/latest/opentofu
	$(GO) run ./scripts/fixturegen -tool tofu $(PLATFORM) -out .cache/latest/opentofu-platform
	TFVIZ_LATEST_FIXTURES=$(CURDIR)/.cache/latest $(GO) test ./internal/report/build -run TestLatestProducersMatchGoldens -count=1 -v

fixtures-opentofu-1.13:
	$(GO) run ./scripts/fixturegen -tool tofu -require 1.13 -out testdata/producer/opentofu-1.13
	$(GO) run ./scripts/fixturegen -tool tofu -require 1.13 $(PLATFORM) -out testdata/producer/opentofu-1.13-platform
