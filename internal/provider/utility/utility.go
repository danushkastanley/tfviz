// Package utility recognises helper providers: resources that support a
// stack but have no place in a cloud architecture, such as random values,
// timers and local files. They are shown as quiet cards with no details,
// because their values are often secrets (passwords, private keys).
package utility

import "sort"

// providers maps a provider source (namespace/type) to what it supplies.
var providers = map[string]string{
	"builtin/terraform": "Built-in data holders and remote state lookups",
	"hashicorp/archive": "Archive files",
	"hashicorp/local":   "Local files",
	"hashicorp/null":    "Placeholder resources and triggers",
	"hashicorp/random":  "Random values",
	"hashicorp/time":    "Time-based values",
	"hashicorp/tls":     "Keys and certificates",
}

// Known reports whether a provider is a recognised helper.
func Known(provider string) bool {
	_, ok := providers[provider]
	return ok
}

// Provider describes one recognised helper provider.
type Provider struct {
	Source   string
	Supplies string
}

// Providers lists the recognised helpers in a stable order.
func Providers() []Provider {
	out := make([]Provider, 0, len(providers))
	for source, supplies := range providers {
		out = append(out, Provider{Source: source, Supplies: supplies})
	}
	sort.Slice(out, func(i, j int) bool { return out[i].Source < out[j].Source })
	return out
}
