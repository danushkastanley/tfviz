package input

import (
	"bytes"
	"encoding/json"
	"sort"
	"strings"
)

// PlanExtras is what a plan says beyond its resource changes. It holds names,
// actions and statuses only: output values and check messages are never read.
type PlanExtras struct {
	// Applyable is nil when the producer does not report the flag.
	Applyable *bool
	// Drifted counts resources the producer found changed outside Terraform.
	Drifted int
	// Outputs are ordered by name for determinism.
	Outputs []OutputChange
	Checks  []Check
	// Deferred counts changes put off to a later plan.
	Deferred int
	// ProviderActions counts action invocations, deferred ones included.
	ProviderActions int
}

// OutputChange is a root output's proposed change, without its value.
type OutputChange struct {
	Name      string
	Actions   []string
	Sensitive bool
}

// Check is the result of a precondition, postcondition, validation or check
// block, without the author's error message.
type Check struct {
	Kind    string
	Address string
	Status  string
}

// planExtrasJSON names only the keys tfviz reads. Output values ("before",
// "after") and check problems have no field here, so they are never decoded.
type planExtrasJSON struct {
	Applyable         *bool                       `json:"applyable"`
	ResourceDrift     []driftJSON                 `json:"resource_drift"`
	OutputChanges     map[string]outputChangeJSON `json:"output_changes"`
	Checks            []checkJSON                 `json:"checks"`
	DeferredChanges   elementCount                `json:"deferred_changes"`
	ActionInvocations elementCount                `json:"action_invocations"`
	DeferredActions   elementCount                `json:"deferred_action_invocations"`
}

type driftJSON struct {
	Address string `json:"address"`
	Deposed string `json:"deposed"`
	Change  struct {
		Actions []string `json:"actions"`
	} `json:"change"`
}

type outputChangeJSON struct {
	Actions         []string `json:"actions"`
	BeforeSensitive any      `json:"before_sensitive"`
	AfterSensitive  any      `json:"after_sensitive"`
}

type checkJSON struct {
	Address struct {
		Kind      string `json:"kind"`
		ToDisplay string `json:"to_display"`
	} `json:"address"`
	Status string `json:"status"`
}

// elementCount counts the entries of a section without keeping them. A
// section that is present but not an array counts as one entry, so an
// unfamiliar shape is still reported and never rejects the plan.
type elementCount int

func (n *elementCount) UnmarshalJSON(data []byte) error {
	dec := json.NewDecoder(bytes.NewReader(data))
	first, err := dec.Token()
	if err != nil || first == nil {
		return nil
	}
	if d, ok := first.(json.Delim); !ok || d != '[' {
		*n = 1
		return nil
	}
	for dec.More() {
		var entry skipped
		if err := dec.Decode(&entry); err != nil {
			return nil
		}
		*n++
	}
	return nil
}

type skipped struct{}

func (*skipped) UnmarshalJSON([]byte) error { return nil }

// readPlanExtras normalises the extra sections and marks drifted resources.
func readPlanExtras(doc planExtrasJSON, resources []Resource) *PlanExtras {
	extras := &PlanExtras{
		Applyable:       doc.Applyable,
		Deferred:        int(doc.DeferredChanges),
		ProviderActions: int(doc.ActionInvocations) + int(doc.DeferredActions),
	}
	byAddress := make(map[string]int, len(resources))
	for i, r := range resources {
		byAddress[r.Address] = i
	}
	for _, d := range doc.ResourceDrift {
		if d.Deposed != "" {
			continue
		}
		extras.Drifted++
		if i, ok := byAddress[d.Address]; ok {
			resources[i].Drift = driftKind(d.Change.Actions)
		}
	}
	for name, change := range doc.OutputChanges {
		extras.Outputs = append(extras.Outputs, OutputChange{
			Name:      name,
			Actions:   change.Actions,
			Sensitive: containsMark(change.BeforeSensitive) || containsMark(change.AfterSensitive),
		})
	}
	sort.Slice(extras.Outputs, func(i, j int) bool { return extras.Outputs[i].Name < extras.Outputs[j].Name })
	for _, c := range doc.Checks {
		extras.Checks = append(extras.Checks, Check{Kind: c.Address.Kind, Address: c.Address.ToDisplay, Status: c.Status})
	}
	return extras
}

func driftKind(actions []string) string {
	for _, a := range actions {
		if a == "delete" {
			return "delete"
		}
	}
	return "update"
}

// knownPlanSections are the top-level keys the reader uses or deliberately
// leaves out. Prior state, planned values, variables and relevant attributes
// repeat or explain what the resource changes already carry.
var knownPlanSections = map[string]bool{
	"format_version": true, "terraform_version": true, "timestamp": true, "complete": true, "errored": true,
	"applyable": true, "resource_changes": true, "configuration": true, "planned_values": true, "prior_state": true,
	"variables": true, "relevant_attributes": true, "resource_drift": true, "output_changes": true, "checks": true,
	"deferred_changes": true, "action_invocations": true, "deferred_action_invocations": true,
}

const maxNamedSections = 8

// unreadSections names top-level sections the reader does not know. Names
// come from the input, so they are reduced to identifier characters.
func unreadSections(sections []string) []string {
	seen := map[string]bool{}
	var out []string
	for _, s := range sections {
		if knownPlanSections[s] {
			continue
		}
		name := sectionName(s)
		if !seen[name] {
			seen[name] = true
			out = append(out, name)
		}
	}
	sort.Strings(out)
	if len(out) > maxNamedSections {
		out = append(out[:maxNamedSections], "and others")
	}
	return out
}

func sectionName(s string) string {
	var b strings.Builder
	for _, r := range s {
		if b.Len() >= 40 {
			break
		}
		if r == '_' || (r >= 'a' && r <= 'z') || (r >= '0' && r <= '9') {
			b.WriteRune(r)
		}
	}
	if b.Len() == 0 {
		return "(unnamed)"
	}
	return b.String()
}
