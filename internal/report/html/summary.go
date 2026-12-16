package html

import (
	"fmt"

	"github.com/danushkastanley/tfviz/internal/report/model"
)

// summaryView is the static, script-free fallback. It keeps the report useful
// when JavaScript is disabled or blocked; the interface replaces it on load.
type summaryView struct {
	Mode    string
	Counts  []summaryCount
	Changes []summaryRow
	// Notes cover what a plan says beyond resource changes.
	Notes []string
	Total int
}

type summaryCount struct {
	Label string
	Count int
}

type summaryRow struct {
	Change  string
	Address string
	Type    string
}

var actionLabels = map[model.Action]string{
	model.ActionCreate:      "Added",
	model.ActionUpdate:      "Modified",
	model.ActionDelete:      "Destroyed",
	model.ActionReplace:     "Replaced",
	model.ActionRead:        "Read during apply",
	model.ActionForget:      "Removed from state (not destroyed)",
	model.ActionUnsupported: "Unsupported action",
	model.ActionNoOp:        "Unchanged",
}

func summarise(report *model.Report) summaryView {
	view := summaryView{Total: len(report.Resources), Mode: "Recorded state"}
	if report.Mode == model.ModePlan {
		view.Mode = "Plan review"
		s := report.Summary
		for _, c := range []summaryCount{
			{actionLabels[model.ActionCreate], s.Create},
			{actionLabels[model.ActionUpdate], s.Update},
			{actionLabels[model.ActionReplace], s.Replace},
			{actionLabels[model.ActionDelete], s.Delete},
			{actionLabels[model.ActionForget], s.Forget},
			{actionLabels[model.ActionRead], s.Read},
			{actionLabels[model.ActionUnsupported], s.Unsupported},
		} {
			if c.Count > 0 {
				view.Counts = append(view.Counts, c)
			}
		}
	}
	for _, r := range report.Resources {
		if r.Change.Action == model.ActionNoOp {
			continue
		}
		view.Changes = append(view.Changes, summaryRow{Change: actionLabels[r.Change.Action], Address: r.Address, Type: r.Type})
	}
	view.Notes = planNotes(report.Plan)
	return view
}

var outputLabels = map[model.OutputAction]string{
	model.OutputCreate:      "added",
	model.OutputUpdate:      "changed",
	model.OutputDelete:      "removed",
	model.OutputUnsupported: "changed in a way tfviz does not recognise",
}

// planNotes lists drift, output changes and failing checks in plain text.
func planNotes(plan *model.PlanDetails) []string {
	if plan == nil {
		return nil
	}
	var notes []string
	if n := plan.Drifted; n == 1 {
		notes = append(notes, "1 resource changed outside Terraform since the last apply")
	} else if n > 1 {
		notes = append(notes, fmt.Sprintf("%d resources changed outside Terraform since the last apply", n))
	}
	for _, o := range plan.Outputs {
		note := fmt.Sprintf("Output %s is %s", o.Name, outputLabels[o.Action])
		if o.Sensitive {
			note += " (sensitive)"
		}
		notes = append(notes, note)
	}
	if n := plan.OutputsOmitted; n > 0 {
		notes = append(notes, fmt.Sprintf("%d more outputs change", n))
	}
	for _, c := range plan.Checks.Failing {
		verb := "failed"
		if c.Status == model.CheckError {
			verb = "could not be evaluated"
		}
		notes = append(notes, fmt.Sprintf("Check %s %s", c.Address, verb))
	}
	if n := plan.Checks.FailingOmitted; n > 0 {
		notes = append(notes, fmt.Sprintf("%d more checks failed", n))
	}
	return notes
}
