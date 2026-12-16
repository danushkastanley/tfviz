import type { ReactNode } from "react";
import { Panel, useReactFlow, useViewport } from "@xyflow/react";
import { Shortcuts } from "./Shortcuts";

export type PointerMode = "select" | "hand";

interface Props {
  mode: PointerMode;
  onModeChange: (mode: PointerMode) => void;
  onFit: () => void;
  duration: number;
}

/** Floating canvas toolbar: zoom, pointer mode and fit to screen. */
export function CanvasToolbar({ mode, onModeChange, onFit, duration }: Props) {
  const flow = useReactFlow();
  const { zoom } = useViewport();
  return (
    <Panel position="bottom-center" className="canvas-toolbar" role="toolbar" aria-label="Canvas">
      <div className="canvas-toolbar__group">
        <ToolButton label="Zoom out" onClick={() => void flow.zoomOut({ duration })}>
          <path d="M3.5 8h9" />
        </ToolButton>
        <button
          type="button"
          className="canvas-toolbar__zoom"
          aria-label={`Zoom ${Math.round(zoom * 100)}%, reset to 100%`}
          onClick={() => void flow.zoomTo(1, { duration })}
        >
          <svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true">
            <circle cx="7" cy="7" r="4.5" />
            <path d="m10.5 10.5 3 3" />
          </svg>
          <span>{Math.round(zoom * 100)}%</span>
        </button>
        <ToolButton label="Zoom in" onClick={() => void flow.zoomIn({ duration })}>
          <path d="M3.5 8h9M8 3.5v9" />
        </ToolButton>
      </div>
      <span className="canvas-toolbar__divider" aria-hidden="true" />
      <div className="canvas-toolbar__group">
        <ToolButton label="Pan mode" pressed={mode === "hand"} onClick={() => onModeChange("hand")}>
          <path d="M5.5 8V4.2a1 1 0 0 1 2 0V7.5m0-4.3a1 1 0 0 1 2 0v4.3m0-3.3a1 1 0 0 1 2 0V9c0 2.8-1.8 4.5-4.3 4.5-1.6 0-2.7-.8-3.5-2.1L2.6 9.2a1 1 0 0 1 1.7-1L5.5 10" />
        </ToolButton>
        <ToolButton label="Select mode" pressed={mode === "select"} onClick={() => onModeChange("select")}>
          <path d="M4 3l8.5 4.2-3.6 1.1-1.3 3.7z" />
        </ToolButton>
      </div>
      <span className="canvas-toolbar__divider" aria-hidden="true" />
      <ToolButton label="Fit diagram to screen" onClick={onFit}>
        <path d="M3 6V3h3M10 3h3v3M13 10v3h-3M6 13H3v-3" />
      </ToolButton>
      <Shortcuts />
    </Panel>
  );
}

function ToolButton({ label, pressed, onClick, children }: { label: string; pressed?: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" className="canvas-toolbar__button" aria-label={label} title={label} aria-pressed={pressed} onClick={onClick}>
      <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
        {children}
      </svg>
    </button>
  );
}
