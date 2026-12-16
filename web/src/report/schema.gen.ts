/* Generated from schema/report.v1.schema.json by scripts/generate-types.mjs. Do not edit. */

/**
 * This interface was referenced by `Report`'s JSON-Schema
 * via the `definition` "Count".
 */
export type Count = number;
/**
 * Opaque report-local identifier.
 *
 * This interface was referenced by `Report`'s JSON-Schema
 * via the `definition` "Id".
 */
export type Id = string;
/**
 * This interface was referenced by `Report`'s JSON-Schema
 * via the `definition` "Family".
 */
export type Family =
  | "network"
  | "security"
  | "compute"
  | "load_balancing"
  | "database"
  | "streaming"
  | "secrets"
  | "encryption"
  | "observability"
  | "storage"
  | "messaging"
  | "configuration"
  | "other";
/**
 * A value carries a payload only when its status is known. Sensitive values never carry a payload, a hash or a fingerprint.
 *
 * This interface was referenced by `Report`'s JSON-Schema
 * via the `definition` "FieldValue".
 */
export type FieldValue =
  | {
      status: "known";
      value: DisplayValue;
    }
  | {
      status: "sensitive" | "unknown" | "absent" | "omitted";
    };
/**
 * This interface was referenced by `Report`'s JSON-Schema
 * via the `definition` "DisplayValue".
 */
export type DisplayValue = string | number | boolean | string[];
/**
 * This interface was referenced by `Report`'s JSON-Schema
 * via the `definition` "RelationshipType".
 */
export type RelationshipType =
  | "subnet_membership"
  | "security_group_attachment"
  | "security_group_rule"
  | "routing"
  | "route_association"
  | "service_reference"
  | "secret_association"
  | "encryption_key"
  | "log_destination";

/**
 * Sanitised tfviz report model, version 1. Only approved, projected metadata appears here; there is deliberately no generic attribute map.
 */
export interface Report {
  /**
   * Every released minor version. Minor versions only add; see docs/decisions/0004-report-schema-versioning.md.
   */
  schema_version: "1.0" | "1.1";
  mode: "plan" | "state";
  /**
   * safe_share replaces identifying values with report-local pseudonyms.
   */
  disclosure: "internal" | "safe_share";
  title: string;
  /**
   * The structure the interface opens in.
   */
  initial_view?: "architecture" | "modules";
  generated_at: string;
  tool: Tool;
  producer: Producer;
  source: Source;
  completeness: Completeness;
  summary: Summary;
  coverage: Coverage;
  resources: Resource[];
  relationships: Relationship[];
  unresolved: UnresolvedReference[];
  groups: Group[];
  warnings: Warning[];
  plan?: PlanDetails;
  icons?: Icons;
}
/**
 * This interface was referenced by `Report`'s JSON-Schema
 * via the `definition` "Tool".
 */
export interface Tool {
  name: "tfviz";
  version: string;
}
/**
 * This interface was referenced by `Report`'s JSON-Schema
 * via the `definition` "Producer".
 */
export interface Producer {
  name: "terraform" | "opentofu" | "unknown";
  version?: string;
  format_version: string;
}
/**
 * Where the input came from. The timestamp describes the input, never the live infrastructure.
 *
 * This interface was referenced by `Report`'s JSON-Schema
 * via the `definition` "Source".
 */
export interface Source {
  kind: "file" | "stdin" | "s3";
  timestamp_status: "known" | "unavailable";
  timestamp?: string;
  /**
   * S3 object version, when the input was read from a versioned bucket.
   */
  object_version?: string;
}
/**
 * This interface was referenced by `Report`'s JSON-Schema
 * via the `definition` "Completeness".
 */
export interface Completeness {
  /**
   * not_reported means the producer gave no completeness signal; it must not be shown as complete.
   */
  status: "complete" | "incomplete" | "not_reported";
}
/**
 * Counts of resource changes. Replacements are counted separately, not as an addition plus a destruction.
 *
 * This interface was referenced by `Report`'s JSON-Schema
 * via the `definition` "Summary".
 */
export interface Summary {
  create: Count;
  update: Count;
  delete: Count;
  replace: Count;
  read: Count;
  forget: Count;
  no_op: Count;
  unsupported: Count;
}
/**
 * This interface was referenced by `Report`'s JSON-Schema
 * via the `definition` "Coverage".
 */
export interface Coverage {
  resources_total: Count;
  resources_supported: Count;
  resources_generic: Count;
  /**
   * Recognised helper resources. Supported, utility and generic add up to the total.
   */
  resources_utility?: number;
}
/**
 * This interface was referenced by `Report`'s JSON-Schema
 * via the `definition` "Resource".
 */
export interface Resource {
  id: Id;
  /**
   * Full Terraform address, including count/for_each keys and module instances.
   */
  address: string;
  label: string;
  type: string;
  family: Family;
  /**
   * association resources exist to connect two others (route table associations, rule and attachment resources). They are counted like any resource and may be drawn as connectors.
   */
  role: "entity" | "association";
  mode: "managed" | "data";
  /**
   * Module instance address; empty for the root module.
   */
  module: string;
  /**
   * Provider namespace/type, without the registry host.
   */
  provider: string;
  /**
   * generic resources receive a deliberately limited card with no projected metadata. utility resources are recognised helpers with no cloud placement and no metadata.
   */
  support: "supported" | "generic" | "utility";
  change: Change;
  groups: ResourceGroups;
  metadata: MetadataField[];
}
/**
 * This interface was referenced by `Report`'s JSON-Schema
 * via the `definition` "Change".
 */
export interface Change {
  /**
   * forget removes a resource from state without destroying it.
   */
  action: "no_op" | "create" | "update" | "delete" | "replace" | "read" | "forget" | "unsupported";
  replace_order?: "delete_first" | "create_first";
  /**
   * @maxItems 4
   */
  producer_actions:
    [] | [string] | [string, string] | [string, string, string] | [string, string, string, string];
  reason?: string;
  /**
   * Approved field keys that force replacement; unapproved paths are counted, not named.
   */
  replace_fields?: string[];
  replace_fields_omitted?: Count;
  /**
   * forgotten: the old object of a replacement is removed from state, not destroyed. drift_changed and drift_deleted: the producer found the resource changed outside Terraform.
   */
  annotations?: ("imported" | "moved" | "forgotten" | "drift_changed" | "drift_deleted")[];
  previous_address?: string;
}
/**
 * Primary placement in each view. Multi-subnet membership is expressed through relationships, never by duplicating the resource.
 *
 * This interface was referenced by `Report`'s JSON-Schema
 * via the `definition` "ResourceGroups".
 */
export interface ResourceGroups {
  architecture: Id;
  modules: Id;
}
/**
 * This interface was referenced by `Report`'s JSON-Schema
 * via the `definition` "MetadataField".
 */
export interface MetadataField {
  key: string;
  label: string;
  before?: FieldValue;
  after?: FieldValue;
  /**
   * Present in plan mode. unknown means the comparison could not be established.
   */
  change_status?: "unchanged" | "changed" | "added" | "removed" | "unknown";
}
/**
 * This interface was referenced by `Report`'s JSON-Schema
 * via the `definition` "Relationship".
 */
export interface Relationship {
  id: Id;
  source: Id;
  target: Id;
  type: RelationshipType;
  /**
   * Whether the association exists before the change, after it, or in both.
   */
  presence: "before" | "after" | "both";
  evidence: Evidence;
}
/**
 * This interface was referenced by `Report`'s JSON-Schema
 * via the `definition` "Evidence".
 */
export interface Evidence {
  /**
   * attribute: a recorded attribute value matched the target's identifier. configuration: an unambiguous configuration reference. association_resource: a dedicated association resource.
   */
  kind: "attribute" | "configuration" | "association_resource";
  field: string;
  via?: Id;
}
/**
 * This interface was referenced by `Report`'s JSON-Schema
 * via the `definition` "UnresolvedReference".
 */
export interface UnresolvedReference {
  source: Id;
  type: RelationshipType;
  field: string;
  reason: "unknown_until_apply" | "external" | "ambiguous" | "sensitive";
}
/**
 * This interface was referenced by `Report`'s JSON-Schema
 * via the `definition` "Group".
 */
export interface Group {
  id: Id;
  view: "architecture" | "modules";
  kind:
    | "account"
    | "region"
    | "vpc"
    | "availability_zone"
    | "subnet"
    | "regional_services"
    | "global_services"
    | "unplaced"
    | "supporting"
    | "module";
  label: string;
  parent?: Id;
  /**
   * unresolved groups collect resources whose placement could not be established.
   */
  placement: "known" | "unresolved";
  /**
   * Opaque report-local identifier.
   */
  resource?: string;
  /**
   * Subnet classification, labelled public or private only when route-table evidence supports it.
   */
  classification?: "public" | "private" | "unknown";
}
/**
 * This interface was referenced by `Report`'s JSON-Schema
 * via the `definition` "Warning".
 */
export interface Warning {
  code:
    | "unsupported_action"
    | "unsupported_resource"
    | "unknown_format_minor"
    | "completeness_not_reported"
    | "incomplete_plan"
    | "deposed_object_skipped"
    | "unread_plan_section"
    | "provider_actions"
    | "deferred_changes"
    | "not_applyable";
  message: string;
  resource?: Id;
}
/**
 * What a plan says beyond its resource changes. Output values and check error messages are never included.
 *
 * This interface was referenced by `Report`'s JSON-Schema
 * via the `definition` "PlanDetails".
 */
export interface PlanDetails {
  /**
   * Resources the producer found changed outside Terraform.
   */
  drifted: number;
  /**
   * @maxItems 500
   */
  outputs: OutputChange[];
  outputs_unchanged: Count;
  /**
   * Changing outputs beyond the listed ones.
   */
  outputs_omitted?: number;
  checks: Checks;
  /**
   * Changes the producer put off to a later plan.
   */
  deferred: number;
  /**
   * Provider actions the plan will invoke. They are counted, not shown.
   */
  provider_actions: number;
}
/**
 * A root output that changes. Its value is never included.
 *
 * This interface was referenced by `Report`'s JSON-Schema
 * via the `definition` "OutputChange".
 */
export interface OutputChange {
  name: string;
  action: "create" | "update" | "delete" | "unsupported";
  sensitive: boolean;
}
/**
 * Results of preconditions, postconditions, validations and check blocks. unknown results are only known after apply.
 *
 * This interface was referenced by `Report`'s JSON-Schema
 * via the `definition` "Checks".
 */
export interface Checks {
  pass: Count;
  fail: Count;
  error: Count;
  unknown: Count;
  /**
   * @maxItems 200
   */
  failing: CheckResult[];
  failing_omitted?: Count;
}
/**
 * A check that failed or errored. The author's error message is withheld.
 *
 * This interface was referenced by `Report`'s JSON-Schema
 * via the `definition` "CheckResult".
 */
export interface CheckResult {
  kind: "resource" | "output" | "check" | "variable" | "other";
  address: string;
  status: "fail" | "error";
}
/**
 * Images from an icon pack the user supplied with --icons. tfviz does not ship provider icons.
 *
 * This interface was referenced by `Report`'s JSON-Schema
 * via the `definition` "Icons".
 */
export interface Icons {
  images: {
    [k: string]: string;
  };
  /**
   * Resource type to icon id.
   */
  by_type: {
    [k: string]: Id;
  };
}
