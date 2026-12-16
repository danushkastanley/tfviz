import type { Structure } from "../graph/canvasModel";
import type { ReportIndex, ViewMode } from "../report/view";

/**
 * What a link to a report can restore. Links carry the report's own opaque
 * IDs (such as r12), never an address or a name, so a link reveals nothing
 * about the infrastructure to anyone without the report.
 */
export interface LinkState {
  resource: string | undefined;
  structure: Structure;
  view: ViewMode;
}

const STRUCTURES: readonly Structure[] = ["architecture", "modules"];
const VIEWS: readonly ViewMode[] = ["changes", "before", "after"];
const RESOURCE_ID = /^r[0-9]{1,6}$/;

export function defaultLinkState(index: ReportIndex): LinkState {
  return {
    resource: undefined,
    structure: index.report.initial_view ?? "architecture",
    view: index.report.mode === "plan" ? "changes" : "after",
  };
}

/** Reads a URL fragment. Anything unknown or invalid falls back to the default. */
export function parseLink(hash: string, index: ReportIndex): LinkState {
  const state = defaultLinkState(index);
  const params = new URLSearchParams(hash.replace(/^#/, ""));
  const resource = params.get("r");
  if (resource !== null && RESOURCE_ID.test(resource) && index.resources.has(resource)) state.resource = resource;
  const structure = params.get("by") as Structure | null;
  if (structure !== null && STRUCTURES.includes(structure)) state.structure = structure;
  const view = params.get("view") as ViewMode | null;
  // State reports have one view; a plan's view is ignored there.
  if (view !== null && VIEWS.includes(view) && index.report.mode === "plan") state.view = view;
  return state;
}

/** The fragment for a state, without the "#". Defaults are left out. */
export function formatLink(state: LinkState, index: ReportIndex): string {
  const defaults = defaultLinkState(index);
  const params = new URLSearchParams();
  if (state.resource !== undefined) params.set("r", state.resource);
  if (state.structure !== defaults.structure) params.set("by", state.structure);
  if (state.view !== defaults.view) params.set("view", state.view);
  return params.toString();
}

/** Keeps the address bar in step without adding history entries. */
export function writeLink(fragment: string): void {
  const current = window.location.hash.replace(/^#/, "");
  if (current === fragment) return;
  try {
    const { pathname, search } = window.location;
    window.history.replaceState(window.history.state, "", `${pathname}${search}${fragment ? `#${fragment}` : ""}`);
  } catch {
    // Some browsers refuse to rewrite file:// addresses. The report still
    // works; only the address bar stays as it was.
  }
}
