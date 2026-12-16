package utility

import "testing"

func TestKnownHelpers(t *testing.T) {
	for provider, want := range map[string]bool{
		"hashicorp/random":  true,
		"hashicorp/null":    true,
		"builtin/terraform": true,
		"hashicorp/aws":     false,
		"example/random":    false,
		"":                  false,
	} {
		if Known(provider) != want {
			t.Errorf("Known(%q) = %v, want %v", provider, !want, want)
		}
	}
}

func TestProvidersAreListedInOrder(t *testing.T) {
	list := Providers()
	if len(list) != len(providers) {
		t.Fatalf("listed %d of %d", len(list), len(providers))
	}
	for i := 1; i < len(list); i++ {
		if list[i-1].Source >= list[i].Source {
			t.Errorf("%s is listed before %s", list[i-1].Source, list[i].Source)
		}
	}
}
