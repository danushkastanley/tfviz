import { Panel } from "@xyflow/react";
import type { ReportIndex } from "../report/view";

/** The path to the group the canvas is focused on, with a way back out. */
export function Breadcrumbs({ index, groupId, onShowAll }: { index: ReportIndex; groupId: string; onShowAll: () => void }) {
  const groups = new Map(index.report.groups.map((g) => [g.id, g]));
  const path: string[] = [];
  for (let g = groups.get(groupId); g; g = g.parent ? groups.get(g.parent) : undefined) path.unshift(g.label);
  return (
    <Panel position="top-center" className="canvas-breadcrumbs">
      <nav aria-label="Focused group">
        <ol>
          {path.map((label, i) => (
            <li key={`${i}-${label}`}>{label}</li>
          ))}
        </ol>
        <button type="button" className="link-button" onClick={onShowAll}>
          Show whole diagram
        </button>
      </nav>
    </Panel>
  );
}
