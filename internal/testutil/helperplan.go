package testutil

import "os"

// HelperPlan is a hand-written plan (testdata/synthetic/helper-plan.json)
// covering what the producer fixtures do not: helper providers, a forgotten
// replacement, drift, output changes, failing checks, deferred changes,
// provider actions and a section tfviz does not know. It plants canaries
// where values must never be read.
func HelperPlan() []byte {
	data, err := os.ReadFile(RepoPath("testdata/synthetic/helper-plan.json"))
	if err != nil {
		panic(err)
	}
	return data
}
