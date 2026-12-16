import { useCallback, useMemo } from "react";
import { useReactFlow, useStoreApi } from "@xyflow/react";
import type { ReportIndex, ViewMode } from "../report/view";
import type { CanvasEdge, CanvasLayout, CanvasNode } from "./layout";
import type { Rect } from "./edgePath";
import { canvasIdsFor } from "./selection";
import { INSETS, MIN_ZOOM, READABLE_ZOOM, frame, isInView, openingViewport, union, zoomAround, type Size, type Viewport } from "./viewport";

/** Room for the breadcrumbs above a focused group. */
const GROUP_INSETS = { ...INSETS, top: 64 };
const PAN_STEP = 96;

/** Resources whose change a reviewer most needs to see first. */
function changedIds(index: ReportIndex, view: ViewMode): string[] {
  if (index.report.mode !== "plan" || view === "before") return [];
  return index.report.resources.filter((r) => r.change.action !== "no_op" && r.change.action !== "read").map((r) => r.id);
}

/**
 * Moves the canvas viewport. Every move keeps the floating toolbar clear of
 * the content it frames.
 */
export function useCanvasCamera(index: ReportIndex, layout: CanvasLayout, view: ViewMode, duration: number) {
  const flow = useReactFlow<CanvasNode, CanvasEdge>();
  const store = useStoreApi();

  return useMemo(() => {
    // React Flow tracks the size of its own pane.
    const pane = (): Size => {
      const { width, height } = store.getState();
      return { width, height };
    };
    const rectsOf = (resourceId: string): Rect[] =>
      canvasIdsFor(index, resourceId, layout.lookup)
        .map((id) => layout.rects.get(id))
        .filter((r): r is Rect => r !== undefined);
    const move = (viewport: Viewport | undefined, ms = duration) => {
      if (viewport) void flow.setViewport(viewport, { duration: ms });
    };
    const roots = () => layout.nodes.filter((n) => !n.parentId).map((n) => layout.rects.get(n.id)).filter((r): r is Rect => r !== undefined);

    return {
      /** The first view of a layout: the selection if there is one, else the changes. */
      open(selectedId: string | undefined) {
        const selected = selectedId ? union(rectsOf(selectedId)) : undefined;
        if (selected) return move(frame(selected, pane(), { minZoom: MIN_ZOOM, maxZoom: 1 }), 0);
        // Cards and collapsed groups are worth framing; an open group that a
        // changed resource defines can span the whole diagram.
        const cards = new Set(layout.nodes.filter((n) => n.data.item.kind !== "group" || n.data.item.collapsed).map((n) => n.id));
        const targets = changedIds(index, view)
          .flatMap((id) => canvasIdsFor(index, id, layout.lookup))
          .filter((id) => cards.has(id))
          .map((id) => layout.rects.get(id))
          .filter((r): r is Rect => r !== undefined);
        move(openingViewport(roots(), targets, pane()), 0);
      },
      showAll() {
        const all = union(roots());
        if (all) move(frame(all, pane(), { minZoom: MIN_ZOOM, maxZoom: 1 }));
      },
      /** Frames a resource chosen from the list, close enough to read. */
      focusResource(resourceId: string) {
        const bounds = union(rectsOf(resourceId));
        if (bounds) move(frame(bounds, pane(), { minZoom: MIN_ZOOM, maxZoom: 1.25, insets: { top: 96, right: 96, bottom: 140, left: 96 } }));
      },
      focusGroup(groupId: string) {
        const rect = layout.rects.get(groupId);
        if (rect) move(frame(rect, pane(), { minZoom: MIN_ZOOM, maxZoom: 1.25, insets: GROUP_INSETS }));
      },
      /** After a click on the canvas: make the card readable without moving it. */
      makeReadable(elementId: string) {
        const rect = layout.rects.get(elementId);
        const current = flow.getViewport();
        if (rect && current.zoom < READABLE_ZOOM) move(zoomAround(rect, current, READABLE_ZOOM));
      },
      /** When keyboard focus lands on a card that is off screen or too small. */
      reveal(elementId: string) {
        const rect = layout.rects.get(elementId);
        if (!rect) return;
        const current = flow.getViewport();
        if (current.zoom >= READABLE_ZOOM && isInView(rect, current, pane())) return;
        const zoom = Math.max(current.zoom, READABLE_ZOOM);
        move(frame(rect, pane(), { minZoom: zoom, maxZoom: zoom }));
      },
      pan(dx: number, dy: number) {
        const current = flow.getViewport();
        move({ ...current, x: current.x + dx * PAN_STEP, y: current.y + dy * PAN_STEP }, 0);
      },
      zoomBy(direction: 1 | -1) {
        void (direction > 0 ? flow.zoomIn({ duration }) : flow.zoomOut({ duration }));
      },
    };
  }, [flow, store, index, layout, view, duration]);
}

export type CanvasCamera = ReturnType<typeof useCanvasCamera>;

/** Keys that move the canvas while focus is inside it. */
export function useCanvasKeys(camera: CanvasCamera) {
  return useCallback(
    (event: React.KeyboardEvent) => {
      if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return;
      const pans: Record<string, [number, number]> = { ArrowLeft: [1, 0], ArrowRight: [-1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] };
      const step = pans[event.key];
      if (step) camera.pan(step[0], step[1]);
      else if (event.key === "+" || event.key === "=") camera.zoomBy(1);
      else if (event.key === "-" || event.key === "_") camera.zoomBy(-1);
      else if (event.key === "0") camera.showAll();
      else return;
      event.preventDefault();
    },
    [camera],
  );
}
