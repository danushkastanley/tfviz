import type { EdgeProps } from "@xyflow/react";
import { useCanvasState } from "./canvasState";
import type { CanvasEdge } from "./layout";

/**
 * Recorded relationships. When a related resource is selected, a short pulse
 * traces the association: a relationship trace, not observed traffic.
 */
export function TraceEdge({ data }: EdgeProps<CanvasEdge>) {
  const state = useCanvasState();
  if (!data) return null;
  const traced = data.relationships.some((rel) => state.tracedEdges.has(rel.id));
  const dimmed = state.selectedId !== undefined && !traced;
  const presences = new Set(data.relationships.map((rel) => rel.presence));
  const presence: Presence = presences.size === 1 ? ([...presences][0] as Presence) : "both";
  const classes = ["trace-edge", `presence-${presence}`, traced ? "is-traced" : "", dimmed ? "is-dimmed" : ""];
  return (
    <g className={classes.join(" ")}>
      <path className="trace-edge__line" d={data.path} fill="none" markerEnd={`url(#${markerId(traced, presence)})`} />
      {traced && <path className="trace-edge__pulse" d={data.path} fill="none" />}
    </g>
  );
}

type Presence = "before" | "after" | "both";

function markerId(traced: boolean, presence: Presence): string {
  if (traced) return "tfviz-arrow-traced";
  return presence === "both" ? "tfviz-arrow" : `tfviz-arrow-${presence}`;
}

const MARKERS: readonly { id: string; className: string }[] = [
  { id: "tfviz-arrow", className: "edge-marker" },
  { id: "tfviz-arrow-traced", className: "edge-marker is-traced" },
  { id: "tfviz-arrow-before", className: "edge-marker presence-before" },
  { id: "tfviz-arrow-after", className: "edge-marker presence-after" },
];

/** Arrowheads shared by every edge; rendered once per canvas. */
export function EdgeMarkers() {
  return (
    <svg className="edge-markers" aria-hidden="true" focusable="false">
      <defs>
        {MARKERS.map((m) => (
          <marker key={m.id} id={m.id} viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" markerUnits="userSpaceOnUse" orient="auto">
            <path className={m.className} d="M0 0.8 7 4 0 7.2z" />
          </marker>
        ))}
      </defs>
    </svg>
  );
}
