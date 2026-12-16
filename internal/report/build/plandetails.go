package build

import (
	"fmt"
	"strings"

	"github.com/danushkastanley/tfviz/internal/input"
	"github.com/danushkastanley/tfviz/internal/report/model"
)

const (
	maxOutputs       = 500
	maxFailingChecks = 200
)

// planDetails summarises the plan sections beyond resource changes. It is
// nil for state. Names and statuses only: no output value or check message
// exists in the snapshot to copy.
func planDetails(snap *input.Snapshot) *model.PlanDetails {
	if snap.Kind != input.KindPlan {
		return nil
	}
	d := &model.PlanDetails{Outputs: []model.OutputChange{}, Checks: model.Checks{Failing: []model.CheckResult{}}}
	extras := snap.Plan
	if extras == nil {
		return d
	}
	d.Drifted = extras.Drifted
	d.Deferred = extras.Deferred
	d.ProviderActions = extras.ProviderActions
	for _, o := range extras.Outputs {
		action, changes := outputAction(o.Actions)
		switch {
		case !changes:
			d.OutputsUnchanged++
		case len(d.Outputs) == maxOutputs:
			d.OutputsOmitted++
		default:
			d.Outputs = append(d.Outputs, model.OutputChange{Name: plainText(o.Name, 256), Action: action, Sensitive: o.Sensitive})
		}
	}
	for _, c := range extras.Checks {
		status, failing := checkStatus(c.Status, &d.Checks)
		switch {
		case !failing:
		case len(d.Checks.Failing) == maxFailingChecks:
			d.Checks.FailingOmitted++
		default:
			d.Checks.Failing = append(d.Checks.Failing, model.CheckResult{Kind: checkKind(c.Kind), Address: plainText(c.Address, 1024), Status: status})
		}
	}
	return d
}

func outputAction(actions []string) (model.OutputAction, bool) {
	switch strings.Join(actions, ",") {
	case "no-op":
		return "", false
	case "create":
		return model.OutputCreate, true
	case "update":
		return model.OutputUpdate, true
	case "delete":
		return model.OutputDelete, true
	default:
		return model.OutputUnsupported, true
	}
}

// checkStatus counts a result and reports whether it failed or errored.
func checkStatus(status string, counts *model.Checks) (model.CheckStatus, bool) {
	switch status {
	case "pass":
		counts.Pass++
	case "fail":
		counts.Fail++
		return model.CheckFail, true
	case "error":
		counts.Error++
		return model.CheckError, true
	default:
		counts.Unknown++
	}
	return "", false
}

func checkKind(kind string) model.CheckKind {
	switch kind {
	case "resource":
		return model.CheckResource
	case "output_value":
		return model.CheckOutput
	case "check":
		return model.CheckBlock
	case "var":
		return model.CheckVariable
	default:
		return model.CheckOther
	}
}

// planWarnings discloses plan content the report counts but does not draw.
func planWarnings(d *model.PlanDetails, snap *input.Snapshot, s model.Summary) []model.Warning {
	if d == nil {
		return nil
	}
	var out []model.Warning
	if n := d.ProviderActions; n > 0 {
		out = append(out, model.Warning{Code: model.WarningProviderActions,
			Message: fmt.Sprintf("This plan runs %d provider %s. tfviz counts provider actions but does not show them yet.", n, plural(n, "action", "actions"))})
	}
	if n := d.Deferred; n > 0 {
		out = append(out, model.Warning{Code: model.WarningDeferredChanges,
			Message: fmt.Sprintf("%d %s deferred to a later plan and not shown here.", n, plural(n, "change is", "changes are"))})
	}
	changes := s.Create + s.Update + s.Delete + s.Replace + s.Forget + s.Unsupported
	// Only Terraform reports the flag, so it becomes a warning rather than
	// a field: the same stack then reads the same from either producer.
	if a := snap.Plan; a != nil && a.Applyable != nil && !*a.Applyable && !snap.Errored && changes > 0 {
		out = append(out, model.Warning{Code: model.WarningNotApplyable,
			Message: "The producer marked this plan as not applyable, although it lists changes."})
	}
	return out
}

// plainText replaces control characters and bounds the length of a name
// taken from the input.
func plainText(s string, limit int) string {
	s = strings.Map(func(r rune) rune {
		if r < 0x20 || r == 0x7f {
			return ' '
		}
		return r
	}, s)
	return clip(s, limit)
}
