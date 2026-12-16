package graph

import (
	"reflect"
	"testing"

	"github.com/danushkastanley/tfviz/internal/input"
	"github.com/danushkastanley/tfviz/internal/report/model"
	"github.com/danushkastanley/tfviz/internal/testutil"
)

func helperGraph(t *testing.T) *Graph {
	t.Helper()
	snap, err := input.Read(testutil.HelperPlan(), input.KindPlan)
	if err != nil {
		t.Fatal(err)
	}
	return Build(snap)
}

func groupOf(t *testing.T, g *Graph, n *Node) model.Group {
	t.Helper()
	for _, group := range g.Groups {
		if group.ID == g.Placement[n.ID].Architecture {
			return group
		}
	}
	t.Fatalf("no architecture group for %s", n.Resource.Address)
	return model.Group{}
}

// OpenTofu reports ["forget","create"] when a resource with
// `lifecycle { destroy = false }` is replaced: the old object leaves state
// and stays in place. It used to be shown as an unsupported change.
func TestForgottenReplacementIsAReplacement(t *testing.T) {
	g := helperGraph(t)
	change := node(t, g, "terraform_data.release").Change
	if change.Action != model.ActionReplace || change.ReplaceOrder != "" {
		t.Fatalf("action %s, order %q", change.Action, change.ReplaceOrder)
	}
	if !reflect.DeepEqual(change.Annotations, []model.Annotation{model.AnnotationForgotten}) {
		t.Errorf("annotations = %v", change.Annotations)
	}
	for _, actions := range [][]string{{"forget", "create"}, {"create", "forget"}} {
		if got := actionOf(actions); got != model.ActionReplace {
			t.Errorf("%v classified as %s", actions, got)
		}
	}
}

func TestDriftIsAnnotated(t *testing.T) {
	g := helperGraph(t)
	if got := node(t, g, "aws_vpc.main").Change.Annotations; !reflect.DeepEqual(got, []model.Annotation{model.AnnotationDriftChanged}) {
		t.Errorf("vpc annotations = %v", got)
	}
	if got := node(t, g, "null_resource.legacy[0]").Change.Annotations; !reflect.DeepEqual(got, []model.Annotation{model.AnnotationDriftDeleted}) {
		t.Errorf("deleted annotations = %v", got)
	}
	if got := node(t, g, "random_password.db").Change.Annotations; len(got) != 0 {
		t.Errorf("undrifted resource annotated %v", got)
	}
}

func TestHelperResourcesSitTogetherWithPlainLabels(t *testing.T) {
	g := helperGraph(t)
	for address, label := range map[string]string{
		"random_password.db":      "db",
		"terraform_data.release":  "release",
		"null_resource.legacy[0]": "legacy[0]",
	} {
		n := node(t, g, address)
		if !n.Utility || n.Supported || n.Label != label {
			t.Errorf("%s: utility %v, supported %v, label %q", address, n.Utility, n.Supported, n.Label)
		}
		if group := groupOf(t, g, n); group.Kind != model.GroupSupporting || group.Label != "Supporting resources" || group.Placement != model.PlacementKnown {
			t.Errorf("%s placed in %+v", address, group)
		}
	}
	if vpc := node(t, g, "aws_vpc.main"); vpc.Utility || !vpc.Supported {
		t.Errorf("an AWS resource was treated as a helper")
	}
	for _, group := range g.Groups {
		if group.Kind == model.GroupUnplaced {
			t.Errorf("helpers must not create a 'placement not established' group")
		}
	}
}

// A provider that only shares a helper's type prefix stays generic.
func TestUnknownProvidersStayGeneric(t *testing.T) {
	doc := `{"format_version":"1.2","resource_changes":[
	 {"address":"random_thing.x","mode":"managed","type":"random_thing","name":"x","provider_name":"registry.terraform.io/acme/random","change":{"actions":["create"],"before":null,"after":{}}}]}`
	snap, err := input.Read([]byte(doc), input.KindPlan)
	if err != nil {
		t.Fatal(err)
	}
	g := Build(snap)
	n := node(t, g, "random_thing.x")
	if n.Utility || n.Supported {
		t.Fatalf("utility %v, supported %v", n.Utility, n.Supported)
	}
	if group := groupOf(t, g, n); group.Kind != model.GroupUnplaced {
		t.Errorf("placed in %s", group.Kind)
	}
}
