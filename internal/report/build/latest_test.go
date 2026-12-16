package build

import (
	"encoding/json"
	"os"
	"path/filepath"
	"strings"
	"testing"

	"github.com/danushkastanley/tfviz/internal/input"
	"github.com/danushkastanley/tfviz/internal/report/model"
	"github.com/danushkastanley/tfviz/internal/testutil"
)

// `make fixtures-latest` regenerates both stacks with whichever terraform and
// tofu are installed and points this test at the result. A new producer
// release must read to the same report as the recorded golden; only its
// version and the time of the plan may differ. Anything else, such as a new
// plan section, a format bump or a changed value, fails here first.
func TestLatestProducersMatchGoldens(t *testing.T) {
	dir := os.Getenv("TFVIZ_LATEST_FIXTURES")
	if dir == "" {
		t.Skip("TFVIZ_LATEST_FIXTURES is not set; run make fixtures-latest")
	}
	for _, set := range []struct{ fresh, golden string }{
		{"terraform", "terraform-1.16"},
		{"terraform-platform", "terraform-1.16-platform"},
		{"opentofu", "opentofu-1.13"},
		{"opentofu-platform", "opentofu-1.13-platform"},
	} {
		for _, kind := range []input.SnapshotKind{input.KindPlan, input.KindState} {
			name := string(kind)
			fresh, _ := renderFile(t, filepath.Join(dir, set.fresh, name+".json"), kind)
			t.Logf("%s %s: %s %s, format %s", set.fresh, name, fresh.Producer.Name, fresh.Producer.Version, fresh.Producer.FormatVersion)

			data, err := os.ReadFile(testutil.RepoPath("testdata/golden/" + set.golden + "-" + name + ".json"))
			if err != nil {
				t.Fatal(err)
			}
			var golden model.Report
			if err := json.Unmarshal(data, &golden); err != nil {
				t.Fatal(err)
			}
			want, got := comparable(t, &golden), comparable(t, fresh)
			if line, a, b, differs := firstDifference(want, got); differs {
				t.Errorf("%s %s no longer reads like golden %s-%s.\nline %d\n  golden: %s\n  latest: %s",
					set.fresh, name, set.golden, name, line, a, b)
			}
		}
	}
}

// comparable drops what a newer release is expected to change.
func comparable(t *testing.T, r *model.Report) []string {
	t.Helper()
	r.Producer.Version = ""
	r.Source.Timestamp = nil
	out, err := json.MarshalIndent(r, "", "  ")
	if err != nil {
		t.Fatal(err)
	}
	return strings.Split(string(out), "\n")
}

func firstDifference(a, b []string) (line int, left, right string, differs bool) {
	for i := 0; i < len(a) || i < len(b); i++ {
		var x, y string
		if i < len(a) {
			x = strings.TrimSpace(a[i])
		}
		if i < len(b) {
			y = strings.TrimSpace(b[i])
		}
		if x != y {
			return i + 1, x, y, true
		}
	}
	return 0, "", "", false
}
