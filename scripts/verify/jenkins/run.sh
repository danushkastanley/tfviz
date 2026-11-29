#!/usr/bin/env bash
# Runs the docs/ci.md Jenkins step on a throwaway local controller and checks
# that only the report is archived. Needs Docker; uses a synthetic fixture plan.
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd)
root=$(cd "$here/../../.." && pwd)
work=$(mktemp -d)
chmod 0755 "$work"   # the controller runs as uid 1000
trap 'docker rm -f tfviz-jenkins >/dev/null 2>&1 || true; rm -rf "$work"' EXIT

(cd "$root" && CGO_ENABLED=0 go build -trimpath -o "$work/tfviz" ./cmd/tfviz)
install -m 0644 "$root/testdata/producer/terraform-1.16/plan.json" "$work/plan.json"
docker rm -f tfviz-jenkins >/dev/null 2>&1 || true
docker build -q -t tfviz-jenkins "$here" >/dev/null
docker run -d --name tfviz-jenkins -p 127.0.0.1:8080:8080 -v "$work:/opt/tfviz:ro" tfviz-jenkins >/dev/null

job=http://127.0.0.1:8080/job/tfviz-report
for _ in $(seq 1 60); do curl -sf "$job/api/json" >/dev/null && break; sleep 3; done
curl -sf -X POST "$job/build"
for _ in $(seq 1 60); do
  result=$(curl -sf "$job/1/api/json" 2>/dev/null | python3 -c 'import sys,json; print(json.load(sys.stdin)["result"])' 2>/dev/null || true)
  [[ -n "$result" && "$result" != "None" ]] && break
  sleep 2
done
[[ "$result" == "SUCCESS" ]] || { curl -s "$job/1/consoleText"; echo "build result: $result" >&2; exit 1; }

archived=$(curl -sf "$job/1/api/json" | python3 -c 'import sys,json; print(" ".join(a["relativePath"] for a in json.load(sys.stdin)["artifacts"]))')
[[ "$archived" == "artefacts/infra-report.html" ]] || { echo "unexpected artefacts: $archived" >&2; exit 1; }

out="$root/out/jenkins-infra-report.html"
mkdir -p "$root/out"
curl -sf -o "$out" "$job/1/artifact/artefacts/infra-report.html"
if grep -v '^#' "$root/testdata/canaries.txt" | grep -v '^$' | grep -q -F -f - "$out"; then
  echo "canary found in archived report" >&2; exit 1
fi
echo "Jenkins archived only the report; canary scan clean. Downloaded to $out"
