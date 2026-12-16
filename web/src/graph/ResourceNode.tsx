import type { KeyboardEvent } from "react";
import { Handle, Position, type NodeProps } from "@xyflow/react";
import { ResourceIcon } from "../icons/ResourceIcon";
import { presentChange } from "../theme/changes";
import { emphasisClass, useCanvasActions, useCanvasState } from "./canvasState";
import type { CanvasNode } from "./layout";
import { ChangeBadge } from "./ChangeBadge";

/** Enter and Space act as a click, which the canvas already handles. */
function activate(event: KeyboardEvent<HTMLElement>) {
  if (event.key !== "Enter" && event.key !== " ") return;
  event.preventDefault();
  event.currentTarget.click();
}

export function ResourceNode({ id, data }: NodeProps<CanvasNode>) {
  const state = useCanvasState();
  const actions = useCanvasActions();
  if (data.item.kind !== "resource") return null;
  const { resource } = data.item;
  const change = presentChange(resource.change.action);
  const classes = [
    "resource-card",
    `tone-${change.tone}`,
    resource.support === "generic" ? "is-generic" : "",
    resource.support === "utility" ? "is-utility" : "",
    resource.mode === "data" ? "is-data" : "",
    emphasisClass(state, [resource.id]),
  ].join(" ");

  return (
    <div
      className={classes}
      data-resource-id={resource.id}
      role="button"
      tabIndex={0}
      aria-pressed={state.selectedId === resource.id}
      aria-label={`${resource.label}, ${resource.type}, ${change.label}`}
      onKeyDown={activate}
      onFocus={(event) => {
        // Only keyboard focus moves the canvas; a click leaves it where it is.
        if (event.currentTarget.matches(":focus-visible")) actions.reveal(id);
      }}
    >
      <Handle type="target" position={Position.Left} isConnectable={false} />
      <span className="resource-card__icon">
        <ResourceIcon resource={resource} />
      </span>
      <span className="resource-card__text">
        <span className="resource-card__label">{resource.label}</span>
        <span className="resource-card__type">{resource.type}</span>
      </span>
      <ChangeBadge action={resource.change.action} compact />
      <Handle type="source" position={Position.Right} isConnectable={false} />
    </div>
  );
}
