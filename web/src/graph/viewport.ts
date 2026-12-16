import type { Rect } from "./edgePath";

export interface Viewport {
  x: number;
  y: number;
  zoom: number;
}

export interface Size {
  width: number;
  height: number;
}

export interface Insets {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

/** Below this zoom, card labels are too small to read. */
export const READABLE_ZOOM = 0.7;
/** The whole diagram may shrink this far, and no further. */
export const MIN_ZOOM = 0.05;

/** Space kept clear around framed content. The bottom leaves room for the toolbar. */
export const INSETS: Insets = { top: 24, right: 24, bottom: 76, left: 24 };

export function union(rects: readonly Rect[]): Rect | undefined {
  if (rects.length === 0) return undefined;
  const left = Math.min(...rects.map((r) => r.x));
  const top = Math.min(...rects.map((r) => r.y));
  const right = Math.max(...rects.map((r) => r.x + r.width));
  const bottom = Math.max(...rects.map((r) => r.y + r.height));
  return { x: left, y: top, width: right - left, height: bottom - top };
}

interface FrameOptions {
  minZoom: number;
  maxZoom: number;
  /** When the bounds do not fit, this part of them stays in view. */
  anchor?: Rect | undefined;
  insets?: Insets;
}

/**
 * The viewport that shows `bounds` as large as the zoom limits allow. Bounds
 * that fit are centred. Bounds that do not fit start at their top-left
 * corner, shifted only as far as needed to keep the anchor in view.
 */
export function frame(bounds: Rect, pane: Size, { minZoom, maxZoom, anchor, insets = INSETS }: FrameOptions): Viewport {
  const width = Math.max(1, pane.width - insets.left - insets.right);
  const height = Math.max(1, pane.height - insets.top - insets.bottom);
  const fit = Math.min(width / Math.max(1, bounds.width), height / Math.max(1, bounds.height));
  const zoom = Math.min(maxZoom, Math.max(minZoom, fit));
  const along = (start: number, size: number, room: number, inset: number, anchorStart?: number, anchorSize?: number) => {
    if (size * zoom <= room) return inset + (room - size * zoom) / 2 - start * zoom;
    if (anchorStart === undefined || anchorSize === undefined) return inset - start * zoom;
    // The anchor's far edge must be visible, unless the anchor itself is too big.
    const end = (anchorStart + anchorSize - start) * zoom;
    if (end <= room) return inset - start * zoom;
    return anchorSize * zoom > room ? inset - anchorStart * zoom : inset + room - (anchorStart + anchorSize) * zoom;
  };
  return {
    x: along(bounds.x, bounds.width, width, insets.left, anchor?.x, anchor?.width),
    y: along(bounds.y, bounds.height, height, insets.top, anchor?.y, anchor?.height),
    zoom,
  };
}

/**
 * The first view of a diagram. A diagram that is readable whole is shown
 * whole. A larger one opens at a readable zoom on what matters most: the
 * changes in a plan, or the top-left of the estate when nothing changes.
 */
export function openingViewport(all: readonly Rect[], targets: readonly Rect[], pane: Size): Viewport | undefined {
  const everything = union(all);
  if (!everything) return undefined;
  const whole = frame(everything, pane, { minZoom: MIN_ZOOM, maxZoom: 1 });
  if (whole.zoom >= READABLE_ZOOM) return whole;
  const first = [...targets].sort((a, b) => a.y - b.y || a.x - b.x)[0];
  return frame(union(targets) ?? everything, pane, { minZoom: READABLE_ZOOM, maxZoom: 1, anchor: first });
}

/** Whether a rectangle is entirely inside the clear part of the pane. */
export function isInView(rect: Rect, viewport: Viewport, pane: Size, insets: Insets = INSETS): boolean {
  const left = rect.x * viewport.zoom + viewport.x;
  const top = rect.y * viewport.zoom + viewport.y;
  return (
    left >= insets.left &&
    top >= insets.top &&
    left + rect.width * viewport.zoom <= pane.width - insets.right &&
    top + rect.height * viewport.zoom <= pane.height - insets.bottom
  );
}

/** Zooms to `zoom` while the centre of `rect` stays where it is on screen. */
export function zoomAround(rect: Rect, viewport: Viewport, zoom: number): Viewport {
  const cx = rect.x + rect.width / 2;
  const cy = rect.y + rect.height / 2;
  return { x: cx * viewport.zoom + viewport.x - cx * zoom, y: cy * viewport.zoom + viewport.y - cy * zoom, zoom };
}
