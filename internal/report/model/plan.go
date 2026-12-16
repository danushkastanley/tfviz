package model

// PlanDetails carries what a plan says beyond its resource changes. It never
// holds an output value or a check's error message.
type PlanDetails struct {
	// Drifted counts resources the producer found changed outside Terraform.
	Drifted int `json:"drifted"`
	// Outputs lists root outputs that change, by name and action only.
	Outputs          []OutputChange `json:"outputs"`
	OutputsUnchanged int            `json:"outputs_unchanged"`
	OutputsOmitted   int            `json:"outputs_omitted,omitempty"`
	Checks           Checks         `json:"checks"`
	// Deferred counts changes the producer put off to a later plan.
	Deferred int `json:"deferred"`
	// ProviderActions counts provider actions the plan will invoke.
	ProviderActions int `json:"provider_actions"`
}

type OutputAction string

const (
	OutputCreate      OutputAction = "create"
	OutputUpdate      OutputAction = "update"
	OutputDelete      OutputAction = "delete"
	OutputUnsupported OutputAction = "unsupported"
)

type OutputChange struct {
	Name      string       `json:"name"`
	Action    OutputAction `json:"action"`
	Sensitive bool         `json:"sensitive"`
}

// Checks summarises preconditions, postconditions, validations and check
// blocks. Unknown means the result is only known after apply.
type Checks struct {
	Pass    int           `json:"pass"`
	Fail    int           `json:"fail"`
	Error   int           `json:"error"`
	Unknown int           `json:"unknown"`
	Failing []CheckResult `json:"failing"`
	// FailingOmitted counts failing checks beyond the listed ones.
	FailingOmitted int `json:"failing_omitted,omitempty"`
}

type CheckKind string

const (
	CheckResource CheckKind = "resource"
	CheckOutput   CheckKind = "output"
	CheckBlock    CheckKind = "check"
	CheckVariable CheckKind = "variable"
	CheckOther    CheckKind = "other"
)

type CheckStatus string

const (
	CheckFail  CheckStatus = "fail"
	CheckError CheckStatus = "error"
)

type CheckResult struct {
	Kind    CheckKind   `json:"kind"`
	Address string      `json:"address"`
	Status  CheckStatus `json:"status"`
}
