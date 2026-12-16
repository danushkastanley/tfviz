package build

import (
	"bytes"
	"encoding/json"
	"reflect"
	"strings"
	"testing"

	"github.com/santhosh-tekuri/jsonschema/v6"

	"github.com/danushkastanley/tfviz/internal/input"
	"github.com/danushkastanley/tfviz/internal/report/model"
	"github.com/danushkastanley/tfviz/internal/testutil"
)

func helperReport(t *testing.T) (*model.Report, []byte) {
	t.Helper()
	snap, err := input.Read(testutil.HelperPlan(), input.KindPlan)
	if err != nil {
		t.Fatal(err)
	}
	report := Report(snap, Options{Source: model.SourceStdin, GeneratedAt: generatedAt, ToolVersion: "test"})
	out, err := json.Marshal(report)
	if err != nil {
		t.Fatal(err)
	}
	return report, out
}

func warningCodes(r *model.Report) map[model.WarningCode]int {
	codes := map[model.WarningCode]int{}
	for _, w := range r.Warnings {
		codes[w.Code]++
	}
	return codes
}

func TestHelperResourcesAreRecognisedWithoutDetails(t *testing.T) {
	report, data := helperReport(t)
	want := model.Coverage{ResourcesTotal: 4, ResourcesSupported: 1, ResourcesUtility: 3}
	if report.Coverage != want {
		t.Errorf("coverage = %+v, want %+v", report.Coverage, want)
	}
	for _, r := range report.Resources {
		if r.Type == "aws_vpc" {
			continue
		}
		if r.Support != model.SupportUtility || len(r.Metadata) != 0 || r.Family != model.FamilyOther {
			t.Errorf("%s: support %s, family %s, %d metadata fields", r.Address, r.Support, r.Family, len(r.Metadata))
		}
	}
	if n := warningCodes(report)[model.WarningUnsupportedResource]; n != 0 {
		t.Errorf("helpers raised %d unsupported-resource warnings", n)
	}
	if report.Summary.Unsupported != 0 || report.Summary.Replace != 1 {
		t.Errorf("summary = %+v", report.Summary)
	}
	testutil.AssertNoCanaries(t, "helper report", data)
}

func TestPlanDetails(t *testing.T) {
	report, data := helperReport(t)
	want := &model.PlanDetails{
		Drifted: 3,
		Outputs: []model.OutputChange{
			{Name: "db_password", Action: model.OutputCreate, Sensitive: true},
			{Name: "endpoint", Action: model.OutputUpdate},
			{Name: "retired", Action: model.OutputDelete, Sensitive: true},
		},
		OutputsUnchanged: 1,
		Checks: model.Checks{Pass: 1, Fail: 1, Error: 1, Unknown: 1, Failing: []model.CheckResult{
			{Kind: model.CheckBlock, Address: "check.health", Status: model.CheckFail},
			{Kind: model.CheckOutput, Address: "output.endpoint", Status: model.CheckError},
		}},
		Deferred:        1,
		ProviderActions: 2,
	}
	if !reflect.DeepEqual(report.Plan, want) {
		t.Errorf("plan details = %+v\nwant %+v", report.Plan, want)
	}
	codes := warningCodes(report)
	for _, code := range []model.WarningCode{model.WarningUnreadPlanSection, model.WarningProviderActions, model.WarningDeferredChanges} {
		if codes[code] != 1 {
			t.Errorf("warning %s raised %d times", code, codes[code])
		}
	}
	if codes[model.WarningNotApplyable] != 0 {
		t.Errorf("an applyable plan was flagged")
	}

	compiler := jsonschema.NewCompiler()
	schema, err := compiler.Compile(testutil.RepoPath("schema/report.v1.schema.json"))
	if err != nil {
		t.Fatal(err)
	}
	doc, err := jsonschema.UnmarshalJSON(bytes.NewReader(data))
	if err != nil {
		t.Fatal(err)
	}
	if err := schema.Validate(doc); err != nil {
		t.Fatalf("report does not match the schema: %v", err)
	}
}

func TestStateReportsHaveNoPlanDetails(t *testing.T) {
	state, _ := render(t, fixtures[1])
	if state.Plan != nil {
		t.Fatalf("state report carries plan details: %+v", state.Plan)
	}
	plan, _ := render(t, fixtures[0])
	if plan.Plan == nil || plan.Plan.Outputs == nil || plan.Plan.Checks.Failing == nil {
		t.Fatalf("plan details must use empty arrays, not null: %+v", plan.Plan)
	}
}

func TestNotApplyableIsFlaggedOnlyWithChanges(t *testing.T) {
	const change = `{"address":"aws_vpc.v","mode":"managed","type":"aws_vpc","name":"v","provider_name":"registry.terraform.io/hashicorp/aws","change":{"actions":["%s"],"before":{},"after":{}}}`
	for _, tt := range []struct {
		name, doc string
		want      int
	}{
		{"changes", `{"format_version":"1.2","complete":true,"applyable":false,"resource_changes":[` + strings.Replace(change, "%s", "update", 1) + `]}`, 1},
		{"nothing to apply", `{"format_version":"1.2","complete":true,"applyable":false,"resource_changes":[` + strings.Replace(change, "%s", "no-op", 1) + `]}`, 0},
		{"errored", `{"format_version":"1.2","complete":false,"errored":true,"applyable":false,"resource_changes":[` + strings.Replace(change, "%s", "update", 1) + `]}`, 0},
		{"not reported", `{"format_version":"1.2","resource_changes":[` + strings.Replace(change, "%s", "update", 1) + `]}`, 0},
	} {
		snap, err := input.Read([]byte(tt.doc), input.KindPlan)
		if err != nil {
			t.Fatalf("%s: %v", tt.name, err)
		}
		report := Report(snap, Options{Source: model.SourceStdin, GeneratedAt: generatedAt, ToolVersion: "test"})
		if got := warningCodes(report)[model.WarningNotApplyable]; got != tt.want {
			t.Errorf("%s: %d not-applyable warnings, want %d", tt.name, got, tt.want)
		}
	}
}

func TestLongOutputAndCheckListsAreCapped(t *testing.T) {
	extras := &input.PlanExtras{}
	for i := 0; i < maxOutputs+7; i++ {
		extras.Outputs = append(extras.Outputs, input.OutputChange{Name: "o", Actions: []string{"create"}})
	}
	for i := 0; i < maxFailingChecks+5; i++ {
		extras.Checks = append(extras.Checks, input.Check{Kind: "check", Address: "check.c", Status: "fail"})
	}
	extras.Outputs = append(extras.Outputs, input.OutputChange{Name: "odd\x00name", Actions: []string{"create", "delete"}})
	d := planDetails(&input.Snapshot{Kind: input.KindPlan, Plan: extras})
	if len(d.Outputs) != maxOutputs || d.OutputsOmitted != 8 {
		t.Errorf("%d outputs listed, %d omitted", len(d.Outputs), d.OutputsOmitted)
	}
	if len(d.Checks.Failing) != maxFailingChecks || d.Checks.FailingOmitted != 5 || d.Checks.Fail != maxFailingChecks+5 {
		t.Errorf("%d failing listed, %d omitted, %d counted", len(d.Checks.Failing), d.Checks.FailingOmitted, d.Checks.Fail)
	}
	if action, changes := outputAction([]string{"create", "delete"}); action != model.OutputUnsupported || !changes {
		t.Errorf("unfamiliar output action = %s", action)
	}
	if got := plainText("a\x00b\nc", 256); got != "a b c" {
		t.Errorf("plainText = %q", got)
	}
}
