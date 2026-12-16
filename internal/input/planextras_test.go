package input

import (
	"fmt"
	"reflect"
	"regexp"
	"strings"
	"testing"

	"github.com/danushkastanley/tfviz/internal/testutil"
)

func TestReadsPlanSectionsBeyondResourceChanges(t *testing.T) {
	snap, err := Read(testutil.HelperPlan(), KindPlan)
	if err != nil {
		t.Fatal(err)
	}
	extras := snap.Plan
	if extras == nil || extras.Applyable == nil || !*extras.Applyable {
		t.Fatalf("applyable flag not read: %+v", extras)
	}
	if extras.Drifted != 3 || extras.Deferred != 1 || extras.ProviderActions != 2 {
		t.Errorf("drifted %d, deferred %d, provider actions %d", extras.Drifted, extras.Deferred, extras.ProviderActions)
	}
	wantOutputs := []OutputChange{
		{Name: "db_password", Actions: []string{"create"}, Sensitive: true},
		{Name: "endpoint", Actions: []string{"update"}},
		{Name: "retired", Actions: []string{"delete"}, Sensitive: true},
		{Name: "vpc_id", Actions: []string{"no-op"}},
	}
	if !reflect.DeepEqual(extras.Outputs, wantOutputs) {
		t.Errorf("outputs = %+v", extras.Outputs)
	}
	wantChecks := []Check{
		{Kind: "check", Address: "check.health", Status: "fail"},
		{Kind: "output_value", Address: "output.endpoint", Status: "error"},
		{Kind: "resource", Address: "aws_vpc.main", Status: "pass"},
		{Kind: "var", Address: "var.phase", Status: "unknown"},
	}
	if !reflect.DeepEqual(extras.Checks, wantChecks) {
		t.Errorf("checks = %+v", extras.Checks)
	}
	if got := resource(t, snap, "aws_vpc.main").Drift; got != "update" {
		t.Errorf("vpc drift = %q", got)
	}
	if got := resource(t, snap, "null_resource.legacy[0]").Drift; got != "delete" {
		t.Errorf("deleted drift = %q", got)
	}
	if got := resource(t, snap, "random_password.db").Drift; got != "" {
		t.Errorf("undrifted resource marked %q", got)
	}
}

// Output values, check messages, drift values and unread sections have no
// field to land in, so no planted value survives reading.
func TestPlanExtrasCarryNoValues(t *testing.T) {
	snap, err := Read(testutil.HelperPlan(), KindPlan)
	if err != nil {
		t.Fatal(err)
	}
	seen := fmt.Sprintf("%+v %+v", *snap.Plan, snap.Notices)
	for _, canary := range []string{"CANARY-OUTPUT-VALUE-3e7c", "CANARY-CHECK-MESSAGE-8d21", "CANARY-UNREAD-SECTION-c6f4"} {
		if strings.Contains(seen, canary) {
			t.Errorf("plan extras or notices contain %s", canary)
		}
	}
}

func TestUnreadSectionsAreNamedSafely(t *testing.T) {
	snap, err := Read(testutil.HelperPlan(), KindPlan)
	if err != nil {
		t.Fatal(err)
	}
	var notice *Notice
	for i := range snap.Notices {
		if snap.Notices[i].Code == NoticeUnreadSection {
			notice = &snap.Notices[i]
		}
	}
	if notice == nil || !strings.Contains(notice.Message, "future_section") {
		t.Fatalf("no notice naming the unread section: %+v", snap.Notices)
	}

	// A hostile key keeps only lower-case identifier characters, is cut
	// short, and long lists are capped.
	keys := []string{"format_version", `<script>alert("CANARY")</script>`, strings.Repeat("a", 90), "", "ÜBER"}
	for i := 0; i < 12; i++ {
		keys = append(keys, fmt.Sprintf("extra_%02d", i))
	}
	got := unreadSections(keys)
	if len(got) != maxNamedSections+1 || got[len(got)-1] != "and others" {
		t.Fatalf("unread = %v", got)
	}
	safe := regexp.MustCompile(`^([a-z0-9_]{1,40}|\(unnamed\))$`)
	for _, name := range unreadSections(keys[:5]) {
		if !safe.MatchString(name) {
			t.Errorf("unsafe section name %q", name)
		}
	}
	if got := unreadSections([]string{"format_version", "resource_changes", "checks"}); got != nil {
		t.Errorf("known sections reported as unread: %v", got)
	}
}

func TestPlanWithoutExtraSections(t *testing.T) {
	snap, err := Read([]byte(`{"format_version":"1.2","resource_changes":[]}`), KindPlan)
	if err != nil {
		t.Fatal(err)
	}
	if snap.Plan == nil || snap.Plan.Applyable != nil || snap.Plan.Drifted != 0 || len(snap.Plan.Outputs) != 0 || len(snap.Notices) != 0 {
		t.Fatalf("plan = %+v, notices = %+v", snap.Plan, snap.Notices)
	}
}

// Sections tfviz only counts may take a shape it does not expect. They must
// be counted, never rejected.
func TestCountedSectionsTolerateUnexpectedShapes(t *testing.T) {
	for doc, want := range map[string][2]int{
		`{"format_version":"1.2","resource_changes":[],"deferred_changes":null,"action_invocations":[]}`:                 {0, 0},
		`{"format_version":"1.2","resource_changes":[],"deferred_changes":{"a":1},"action_invocations":"x"}`:             {1, 1},
		`{"format_version":"1.2","resource_changes":[],"deferred_changes":[1,"a",{"b":[2]}],"action_invocations":[[]]}`:  {3, 1},
		`{"format_version":"1.2","resource_changes":[],"action_invocations":[{}],"deferred_action_invocations":[{},{}]}`: {0, 3},
	} {
		snap, err := Read([]byte(doc), KindPlan)
		if err != nil {
			t.Fatalf("%s: %v", doc, err)
		}
		if got := [2]int{snap.Plan.Deferred, snap.Plan.ProviderActions}; got != want {
			t.Errorf("%s: deferred and actions = %v, want %v", doc, got, want)
		}
	}
}

func TestScanListsTopLevelSections(t *testing.T) {
	keys, err := scan([]byte(`{"a":{"x":{"y":1}},"b":[{"c":2}],"d":"e","f":null,"g":3}`))
	if err != nil {
		t.Fatal(err)
	}
	if want := []string{"a", "b", "d", "f", "g"}; !reflect.DeepEqual(keys, want) {
		t.Fatalf("keys = %v, want %v", keys, want)
	}
	if keys, err := scan([]byte(`["a","b"]`)); err != nil || len(keys) != 0 {
		t.Fatalf("array input gave keys %v (%v)", keys, err)
	}
}
