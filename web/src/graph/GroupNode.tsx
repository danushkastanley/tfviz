import { Handle, Position, type NodeProps } from "@xyflow/react";
import { emphasisClass, useCanvasActions, useCanvasState } from "./canvasState";
import type { CanvasNode } from "./layout";
import { ChangeBadge } from "./ChangeBadge";
import { presentChange } from "../theme/changes";
import { useReportIndex } from "../app/reportContext";

const KIND_LABEL: Record<string, string> = {
  account: "Account",
  region: "Region",
  vpc: "VPC",
  availability_zone: "Availability zone",
  subnet: "Subnet",
  regional_services: "Regional",
  global_services: "Global",
  unplaced: "Unplaced",
  supporting: "Supporting",
  module: "Module",
};

export function GroupNode({ id, data }: NodeProps<CanvasNode>) {
  const state = useCanvasState();
  const actions = useCanvasActions();
  const index = useReportIndex();
  if (data.item.kind !== "group") return null;
  const { group, collapsed } = data.item;
  const resource = group.resource ? index.resources.get(group.resource) : undefined;
  const ids = resource ? [group.id, resource.id] : [group.id];
  const classes = [
    "group-node",
    `group-${group.kind}`,
    group.classification ? `subnet-${group.classification}` : "",
    group.placement === "unresolved" ? "is-unresolved" : "",
    collapsed ? "is-collapsed" : "",
    resource || collapsed ? emphasisClass(state, ids) : "",
  ].join(" ");

  return (
    <div className={classes} data-group-id={group.id} onDoubleClick={() => actions.focusGroup(group.id)}>
      <Handle type="target" position={Position.Left} isConnectable={false} />
      <div className="group-node__header">
        <button
          type="button"
          className="group-node__toggle nodrag"
          aria-expanded={!collapsed}
          aria-label={`${collapsed ? "Expand" : "Collapse"} ${KIND_LABEL[group.kind] ?? "group"} ${group.label}`}
          onClick={(event) => {
            event.stopPropagation();
            actions.toggleGroup(group.id);
          }}
        >
          <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
            <path d="M3 4.5 6 7.5 9 4.5" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
        {resource ? (
          // A group that is itself a resource (a VPC or subnet) can be selected
          // from the keyboard. The click reaches the canvas like any other.
          <button
            type="button"
            className="group-node__label group-node__select nodrag"
            aria-pressed={state.selectedId === resource.id}
            aria-label={`${KIND_LABEL[group.kind] ?? "Group"} ${group.label}, ${presentChange(resource.change.action).label}`}
            onFocus={(event) => {
              if (event.currentTarget.matches(":focus-visible")) actions.reveal(id);
            }}
          >
            {group.label}
          </button>
        ) : (
          <span className="group-node__label">{group.label}</span>
        )}
        {/* Subnets carry a public/private badge instead, leaving room for the name. */}
        {group.kind !== "subnet" && <span className="group-node__kind">{KIND_LABEL[group.kind] ?? group.kind}</span>}
        {group.classification && group.classification !== "unknown" && (
          <span className="group-node__classification">{group.classification}</span>
        )}
        {resource && <ChangeBadge action={resource.change.action} compact />}
      </div>
      {collapsed && (
        <p className="group-node__summary">
          {collapsed.resources} {collapsed.resources === 1 ? "resource" : "resources"}
          {collapsed.changed > 0 ? ` · ${collapsed.changed} changing` : " · no changes"}
        </p>
      )}
      <Handle type="source" position={Position.Right} isConnectable={false} />
    </div>
  );
}
