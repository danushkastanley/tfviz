package build

import (
	"bytes"
	"encoding/json"
	"flag"
	"os"
	"testing"
	"time"

	"github.com/santhosh-tekuri/jsonschema/v6"

	"github.com/danushkastanley/tfviz/internal/input"
	"github.com/danushkastanley/tfviz/internal/report/model"
	"github.com/danushkastanley/tfviz/internal/testutil"
)

var update = flag.Bool("update", false, "rewrite golden report files")

var generatedAt = time.Date(2026, 10, 3, 9, 0, 0, 0, time.UTC)

type fixture struct {
	name string
	path string
	kind input.SnapshotKind
}

var fixtures = []fixture{
	{"terraform-1.16-plan", "terraform-1.16/plan.json", input.KindPlan},
	{"terraform-1.16-state", "terraform-1.16/state.json", input.KindState},
	{"opentofu-1.13-plan", "opentofu-1.13/plan.json", input.KindPlan},
	{"opentofu-1.13-state", "opentofu-1.13/state.json", input.KindState},
	{"terraform-1.16-platform-plan", "terraform-1.16-platform/plan.json", input.KindPlan},
	{"terraform-1.16-platform-state", "terraform-1.16-platform/state.json", input.KindState},
	{"opentofu-1.13-platform-plan", "opentofu-1.13-platform/plan.json", input.KindPlan},
	{"opentofu-1.13-platform-state", "opentofu-1.13-platform/state.json", input.KindState},
	{"terraform-1.17-plan", "terraform-1.17/plan.json", input.KindPlan},
	{"terraform-1.17-state", "terraform-1.17/state.json", input.KindState},
	{"terraform-1.17-platform-plan", "terraform-1.17-platform/plan.json", input.KindPlan},
	{"terraform-1.17-platform-state", "terraform-1.17-platform/state.json", input.KindState},
}

func render(t *testing.T, f fixture) (*model.Report, []byte) {
	t.Helper()
	return renderFile(t, testutil.RepoPath("testdata/producer/"+f.path), f.kind)
}

func renderFile(t *testing.T, path string, kind input.SnapshotKind) (*model.Report, []byte) {
	t.Helper()
	data, err := os.ReadFile(path)
	if err != nil {
		t.Fatal(err)
	}
	snap, err := input.Read(data, kind)
	if err != nil {
		t.Fatal(err)
	}
	report := Report(snap, Options{Source: model.SourceStdin, GeneratedAt: generatedAt, ToolVersion: "test"})
	out, err := json.MarshalIndent(report, "", "  ")
	if err != nil {
		t.Fatal(err)
	}
	return report, append(out, '\n')
}

// Golden files pin the complete report model for each fixture. Review the
// diff when they change; regenerate with: go test ./internal/report/build -update
func TestGoldenReports(t *testing.T) {
	compiler := jsonschema.NewCompiler()
	compiler.AssertFormat()
	schema, err := compiler.Compile(testutil.RepoPath("schema/report.v1.schema.json"))
	if err != nil {
		t.Fatal(err)
	}
	for _, f := range fixtures {
		t.Run(f.name, func(t *testing.T) {
			_, got := render(t, f)
			doc, err := jsonschema.UnmarshalJSON(bytes.NewReader(got))
			if err != nil {
				t.Fatal(err)
			}
			if err := schema.Validate(doc); err != nil {
				t.Fatalf("report does not match the schema: %v", err)
			}
			testutil.AssertNoCanaries(t, f.name+" report", got)

			golden := testutil.RepoPath("testdata/golden/" + f.name + ".json")
			if *update {
				if err := os.WriteFile(golden, got, 0o644); err != nil {
					t.Fatal(err)
				}
			}
			want, err := os.ReadFile(golden)
			if err != nil {
				t.Fatalf("missing golden file (run with -update): %v", err)
			}
			if !bytes.Equal(got, want) {
				t.Fatalf("report differs from %s; review and run with -update if intended", golden)
			}
		})
	}
}

func TestReportIsDeterministic(t *testing.T) {
	_, a := render(t, fixtures[0])
	_, b := render(t, fixtures[0])
	if !bytes.Equal(a, b) {
		t.Fatal("the same input produced different reports")
	}
}

// Exports of the same stack must describe the same infrastructure, whichever
// producer, producer release or provider release wrote them. Only producer
// details and completeness reporting differ.
func TestProducersAgree(t *testing.T) {
	for _, pair := range [][2]fixture{
		{fixtures[0], fixtures[2]}, {fixtures[1], fixtures[3]}, {fixtures[4], fixtures[6]}, {fixtures[5], fixtures[7]},
		{fixtures[0], fixtures[8]}, {fixtures[1], fixtures[9]}, {fixtures[4], fixtures[10]}, {fixtures[5], fixtures[11]},
	} {
		first, _ := render(t, pair[0])
		second, _ := render(t, pair[1])
		for _, r := range []*model.Report{first, second} {
			r.Producer, r.Completeness, r.Warnings, r.Source = model.Producer{}, model.Completeness{}, nil, model.Source{}
		}
		a, _ := json.Marshal(first)
		b, _ := json.Marshal(second)
		if !bytes.Equal(a, b) {
			t.Errorf("%s and %s describe different infrastructure", pair[0].name, pair[1].name)
		}
	}
}

func TestSummaryAndWarnings(t *testing.T) {
	plan, _ := render(t, fixtures[0])
	want := model.Summary{Create: 3, Update: 6, Delete: 1, Replace: 2, Read: 1, NoOp: 26}
	if plan.Summary != want {
		t.Errorf("summary = %+v, want %+v", plan.Summary, want)
	}
	if plan.Coverage != (model.Coverage{ResourcesTotal: 39, ResourcesSupported: 39}) {
		t.Errorf("coverage = %+v", plan.Coverage)
	}
	if plan.Source.TimestampStatus != model.TimestampKnown || plan.Completeness.Status != model.CompletenessComplete {
		t.Errorf("source %+v completeness %+v", plan.Source, plan.Completeness)
	}
	tofu, _ := render(t, fixtures[2])
	if tofu.Completeness.Status != model.CompletenessNotReported {
		t.Errorf("OpenTofu completeness = %s", tofu.Completeness.Status)
	}
	found := false
	for _, w := range tofu.Warnings {
		found = found || w.Code == model.WarningCompletenessNotReported
	}
	if !found {
		t.Error("missing completeness warning for OpenTofu")
	}
}

// Regression: an input with no relationships once produced "unresolved": null,
// which violates the schema and stops the interface from opening the report.
func TestEmptyCollectionsAreArrays(t *testing.T) {
	for _, doc := range []string{
		`{"format_version":"1.2","resource_changes":[]}`,
		`{"format_version":"1.0"}`,
	} {
		kind := input.KindPlan
		if !bytes.Contains([]byte(doc), []byte("resource_changes")) {
			kind = input.KindState
		}
		snap, err := input.Read([]byte(doc), kind)
		if err != nil {
			t.Fatal(err)
		}
		out, _ := json.Marshal(Report(snap, Options{Source: model.SourceFile, GeneratedAt: generatedAt, ToolVersion: "test"}))
		if bytes.Contains(out, []byte("null")) {
			t.Fatalf("report contains null: %s", out)
		}
		compiler := jsonschema.NewCompiler()
		schema, err := compiler.Compile(testutil.RepoPath("schema/report.v1.schema.json"))
		if err != nil {
			t.Fatal(err)
		}
		parsed, _ := jsonschema.UnmarshalJSON(bytes.NewReader(out))
		if err := schema.Validate(parsed); err != nil {
			t.Fatalf("empty report does not match the schema: %v", err)
		}
	}
}

// Plan M2 exit criterion: equivalent state inputs produce equivalent topology.
func TestRawStateMatchesExportedState(t *testing.T) {
	for _, producer := range []string{"terraform-1.16", "opentofu-1.13", "terraform-1.16-platform", "opentofu-1.13-platform", "terraform-1.17", "terraform-1.17-platform"} {
		raw, _ := render(t, fixture{producer + "-raw", producer + "/prior.tfstate", input.KindState})
		exported, _ := render(t, fixture{producer + "-state", producer + "/state.json", input.KindState})
		for _, r := range []*model.Report{raw, exported} {
			r.Producer = model.Producer{}
		}
		a, _ := json.Marshal(raw)
		b, _ := json.Marshal(exported)
		if !bytes.Equal(a, b) {
			t.Errorf("%s: raw state and show -json state produce different reports", producer)
		}
		testutil.AssertNoCanaries(t, producer+" raw state report", a)
	}
}
