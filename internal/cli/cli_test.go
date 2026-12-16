package cli

import (
	"bytes"
	"encoding/json"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"

	"github.com/danushkastanley/tfviz/internal/testutil"
)

type result struct {
	code           int
	stdout, stderr string
}

func run(t *testing.T, stdin []byte, args ...string) result {
	t.Helper()
	var out, errOut bytes.Buffer
	code := Run(args, Env{
		Stdin:   bytes.NewReader(stdin),
		Stdout:  &out,
		Stderr:  &errOut,
		Now:     func() time.Time { return time.Date(2026, 10, 3, 9, 0, 0, 0, time.UTC) },
		Version: "test",
	})
	return result{code, out.String(), errOut.String()}
}

func producer(path string) string { return testutil.RepoPath("testdata/producer/" + path) }

func TestGeneratesPlanAndStateReports(t *testing.T) {
	dir := t.TempDir()
	for _, tt := range []struct {
		command, input string
	}{
		{"plan", "terraform-1.16/plan.json"},
		{"plan", "opentofu-1.13/plan.json"},
		{"state", "terraform-1.16/state.json"},
		{"state", "opentofu-1.13/state.json"},
		{"state", "terraform-1.16/prior.tfstate"},
		{"state", "opentofu-1.13/prior.tfstate"},
		{"plan", "terraform-1.17/plan.json"},
		{"state", "terraform-1.17/state.json"},
		{"state", "terraform-1.17/prior.tfstate"},
	} {
		out := filepath.Join(dir, strings.ReplaceAll(tt.input, "/", "-")+".html")
		res := run(t, nil, tt.command, "--input", producer(tt.input), "--output", out)
		if res.code != ExitOK {
			t.Fatalf("%s %s: exit %d: %s", tt.command, tt.input, res.code, res.stderr)
		}
		info, err := os.Stat(out)
		if err != nil {
			t.Fatal(err)
		}
		if info.Mode().Perm() != 0o600 {
			t.Errorf("report permissions = %v, want 0600", info.Mode().Perm())
		}
		page, _ := os.ReadFile(out)
		testutil.AssertNoCanaries(t, "report "+tt.input, page)
		testutil.AssertNoCanaries(t, "stdout", []byte(res.stdout))
		testutil.AssertNoCanaries(t, "stderr", []byte(res.stderr))
		if !strings.HasPrefix(res.stderr, "Wrote ") {
			t.Errorf("unexpected summary: %s", res.stderr)
		}
	}
}

func TestReadsStandardInput(t *testing.T) {
	data, _ := os.ReadFile(producer("terraform-1.16/plan.json"))
	out := filepath.Join(t.TempDir(), "report.html")
	res := run(t, data, "plan", "--input", "-", "--output", out, "--title", "Orders platform")
	if res.code != ExitOK {
		t.Fatalf("exit %d: %s", res.code, res.stderr)
	}
	page, _ := os.ReadFile(out)
	if !bytes.Contains(page, []byte("<title>Orders platform</title>")) || !bytes.Contains(page, []byte(`"kind":"stdin"`)) {
		t.Fatal("title or source kind missing")
	}
}

func TestExitCodes(t *testing.T) {
	dir := t.TempDir()
	existing := filepath.Join(dir, "existing.html")
	_ = os.WriteFile(existing, []byte("keep me"), 0o600)
	plan := producer("terraform-1.16/plan.json")
	tests := []struct {
		name string
		args []string
		code int
		msg  string
	}{
		{"no command", nil, ExitUnsupported, "Usage"},
		{"unknown command", []string{"draw"}, ExitUnsupported, "unknown command"},
		{"unknown flag", []string{"plan", "--colour", "x"}, ExitUnsupported, "invalid options"},
		{"missing input", []string{"plan", "--output", filepath.Join(dir, "a.html")}, ExitUnsupported, "--input is required"},
		{"missing output", []string{"plan", "--input", plan}, ExitUnsupported, "--output is required"},
		{"stdout output", []string{"plan", "--input", plan, "--output", "-"}, ExitUnsupported, "must be a file path"},
		{"refuses overwrite", []string{"plan", "--input", plan, "--output", existing}, ExitUnsupported, "--force"},
		{"wrong kind", []string{"state", "--input", plan, "--output", filepath.Join(dir, "b.html")}, ExitUnsupported, "is a plan"},
		{"raw state as plan", []string{"plan", "--input", producer("terraform-1.16/prior.tfstate"), "--output", filepath.Join(dir, "c.html")}, ExitUnsupported, "not a plan"},
		{"missing file", []string{"plan", "--input", filepath.Join(dir, "nope.json"), "--output", filepath.Join(dir, "d.html")}, ExitFailure, "cannot read"},
		{"directory input", []string{"plan", "--input", dir, "--output", filepath.Join(dir, "e.html")}, ExitUnsupported, "regular file"},
		{"strict", []string{"plan", "--input", producer("terraform-1.16-platform/plan.json"), "--output", filepath.Join(dir, "f.html"), "--strict"}, ExitUnsupported, "unsupported resource"},
		{"strict passes when fully supported", []string{"plan", "--input", plan, "--output", filepath.Join(dir, "h.html"), "--strict"}, ExitOK, "Wrote"},
		{"bad view", []string{"plan", "--input", plan, "--output", filepath.Join(dir, "g.html"), "--view", "graph"}, ExitUnsupported, "--view"},
		{"inapplicable option", []string{"version", "--input", plan}, ExitOK, ""},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			res := run(t, nil, tt.args...)
			if res.code != tt.code || !strings.Contains(res.stderr+res.stdout, tt.msg) {
				t.Fatalf("exit %d (want %d), output: %s%s", res.code, tt.code, res.stdout, res.stderr)
			}
		})
	}
	if kept, _ := os.ReadFile(existing); string(kept) != "keep me" {
		t.Fatal("an existing report was replaced without --force")
	}
	for _, name := range []string{"b.html", "c.html", "f.html"} {
		if _, err := os.Stat(filepath.Join(dir, name)); err == nil {
			t.Errorf("%s was written despite the failure", name)
		}
	}
	if matches, _ := filepath.Glob(filepath.Join(dir, ".tfviz-*")); len(matches) > 0 {
		t.Errorf("temporary files left behind: %v", matches)
	}
}

func TestForceReplaces(t *testing.T) {
	out := filepath.Join(t.TempDir(), "report.html")
	_ = os.WriteFile(out, []byte("old"), 0o644)
	if res := run(t, nil, "plan", "--input", producer("terraform-1.16/plan.json"), "--output", out, "--force"); res.code != ExitOK {
		t.Fatalf("exit %d: %s", res.code, res.stderr)
	}
	info, _ := os.Stat(out)
	if info.Size() < 1000 || info.Mode().Perm() != 0o600 {
		t.Fatalf("replacement report: size %d perm %v", info.Size(), info.Mode().Perm())
	}
}

func TestErrorsNeverEchoInput(t *testing.T) {
	out := filepath.Join(t.TempDir(), "r.html")
	res := run(t, []byte(`{"format_version":"CANARY-DB-PASSWORD-a41c"}`), "plan", "--input", "-", "--output", out)
	if res.code != ExitUnsupported {
		t.Fatalf("exit %d", res.code)
	}
	testutil.AssertNoCanaries(t, "stderr", []byte(res.stderr))
}

func TestVersionAndHelp(t *testing.T) {
	if res := run(t, nil, "version"); res.code != ExitOK || res.stdout != "tfviz test\n" {
		t.Fatalf("version: %+v", res)
	}
	if res := run(t, nil, "plan", "--help"); res.code != ExitOK || !strings.Contains(res.stderr, "-strict") {
		t.Fatalf("help: %+v", res)
	}
}

// strictCase renders the helper plan, without the named sections, in strict
// mode from standard input.
func strictCase(t *testing.T, drop ...string) result {
	t.Helper()
	var doc map[string]json.RawMessage
	if err := json.Unmarshal(testutil.HelperPlan(), &doc); err != nil {
		t.Fatal(err)
	}
	for _, key := range drop {
		delete(doc, key)
	}
	plan, err := json.Marshal(doc)
	if err != nil {
		t.Fatal(err)
	}
	return run(t, plan, "plan", "--input", "-", "--output", filepath.Join(t.TempDir(), "r.html"), "--strict")
}

// Helper resources such as random_password and terraform_data used to fail
// --strict as unsupported. Sections the report cannot show still fail it.
func TestStrictAcceptsHelpersAndRejectsUnshownSections(t *testing.T) {
	all := []string{"future_section", "action_invocations", "deferred_changes"}
	res := strictCase(t, all...)
	if res.code != ExitOK || !strings.Contains(res.stderr, "4 resources (1 fully supported, 3 helper)") {
		t.Fatalf("helpers alone: exit %d: %s", res.code, res.stderr)
	}
	if !strings.Contains(res.stderr, "3 changed outside Terraform") {
		t.Errorf("drift is missing from the result line: %s", res.stderr)
	}
	for kept, msg := range map[string]string{
		"future_section":     "does not read yet: future_section",
		"action_invocations": "2 provider actions",
		"deferred_changes":   "1 change is deferred",
	} {
		var drop []string
		for _, key := range all {
			if key != kept {
				drop = append(drop, key)
			}
		}
		res := strictCase(t, drop...)
		if res.code != ExitUnsupported || !strings.Contains(res.stderr, msg) {
			t.Errorf("%s: exit %d: %s", kept, res.code, res.stderr)
		}
		testutil.AssertNoCanaries(t, kept+" output", []byte(res.stdout+res.stderr))
	}
}

// Nothing from helper values, output values, check messages or unread
// sections reaches the page, in either disclosure.
func TestHelperPlanReportsCarryNoPlantedValues(t *testing.T) {
	for _, extra := range [][]string{nil, {"--safe-share"}} {
		out := filepath.Join(t.TempDir(), "r.html")
		res := run(t, testutil.HelperPlan(), append([]string{"plan", "--input", "-", "--output", out}, extra...)...)
		if res.code != ExitOK {
			t.Fatalf("exit %d: %s", res.code, res.stderr)
		}
		page, _ := os.ReadFile(out)
		testutil.AssertNoCanaries(t, "helper report", page)
		testutil.AssertNoCanaries(t, "helper output", []byte(res.stdout+res.stderr))
		shared := len(extra) > 0
		for _, name := range []string{`"db_password"`, `"check.health"`, `"output.endpoint"`, "random_password.db", "helper-main"} {
			if bytes.Contains(page, []byte(name)) == shared {
				t.Errorf("safe-share %v: %s presence is wrong", shared, name)
			}
		}
		if shared && !bytes.Contains(page, []byte(`"output_1"`)) {
			t.Error("safe-share report lost its numbered outputs")
		}
	}
}

func TestSafeShare(t *testing.T) {
	out := filepath.Join(t.TempDir(), "shared.html")
	res := run(t, nil, "plan", "--input", producer("terraform-1.16/plan.json"), "--output", out, "--safe-share", "--title", "Orders platform")
	if res.code != ExitOK {
		t.Fatalf("exit %d: %s", res.code, res.stderr)
	}
	page, _ := os.ReadFile(out)
	if !bytes.Contains(page, []byte(`"disclosure":"safe_share"`)) {
		t.Fatal("report is not marked safe-share")
	}
	for _, leak := range []string{"Orders platform", "review-orders", "review-platform", "111122223333", "aws_db_instance.orders"} {
		if bytes.Contains(page, []byte(leak)) {
			t.Errorf("safe-share report contains %q", leak)
		}
	}
	testutil.AssertNoCanaries(t, "safe-share report", page)
}
