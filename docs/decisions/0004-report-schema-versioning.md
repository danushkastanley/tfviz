# ADR 0004: Additive changes to the report schema

- **Status:** Proposed
- **Date:** 16 December 2026

## Context

`schema/report.v1.schema.json` pinned `schema_version` to `1.0` and forbids extra properties on every object. That strictness is a security guard: nothing can reach the interface unless the schema names it, so a generic attribute map cannot slip in.

It also meant there was no agreed way to add a field. Reading more of the plan (drift, output changes, checks) and recognising helper resources both need new fields and new enum values.

## Decision

The schema keeps major version 1 and gains minor versions.

- **A minor version may add** an optional property, a new enum value or a new definition. Each addition is listed in the release notes.
- **A minor version may remove** an enum value only if no released tfviz ever emitted it.
- **A major version is needed** to remove or rename a property, change what a value means, or make an optional property required. A major version gets a new schema file.
- **Extra properties stay forbidden** on every object. There is still no generic map of attributes.
- **`schema_version` lists every released minor**, so an older report still validates against the current schema file.
- **The interface accepts only the version it was built with.** A report embeds its own interface, and `tfviz explore` serves both from one binary, so the two always match.

Version 1.1 makes these changes:

| Change | Kind |
| --- | --- |
| `plan`: drift count, output changes, check results, deferred and provider action counts | New optional property |
| `coverage.resources_utility` | New optional property |
| `support: utility` | New enum value |
| Group kind `supporting` | New enum value |
| Annotations `drift_changed` and `drift_deleted` | New enum values |
| Warnings `unread_plan_section`, `provider_actions`, `deferred_changes`, `not_applyable` | New enum values |
| Warnings `unresolved_relationship` and `limit_reached` | Removed; never emitted |

## Consequences

- Output changes are listed by name and action only. Output values are never read into the model, and `--safe-share` replaces the names. This narrows one statement in the implementation plan, which said root outputs are not embedded in the report: their values still are not, but the names of outputs that change now are. An output name is chosen by the stack's author, like a resource name, and is treated the same way.
- Check results carry the address and status. The author's error messages are withheld, because they are free text and can quote values.
- Anyone reading report JSON outside tfviz must accept unknown enum values within major version 1.
- Golden reports change with every minor version, so the diff shows exactly what was added.
