import { describe, expect, it } from "vitest";
import { INSETS, READABLE_ZOOM, frame, isInView, openingViewport, union, zoomAround } from "./viewport";

const pane = { width: 1000, height: 700 };
const rect = (x: number, y: number, width: number, height: number) => ({ x, y, width, height });
/** Where a rectangle lands on screen. */
const onScreen = (r: ReturnType<typeof rect>, v: { x: number; y: number; zoom: number }) => rect(r.x * v.zoom + v.x, r.y * v.zoom + v.y, r.width * v.zoom, r.height * v.zoom);

describe("frame", () => {
  it("centres content that fits and keeps the toolbar clear", () => {
    const bounds = rect(100, 50, 400, 200);
    const v = frame(bounds, pane, { minZoom: 0.05, maxZoom: 1 });
    expect(v.zoom).toBe(1);
    const shown = onScreen(bounds, v);
    expect(shown.x - INSETS.left).toBeCloseTo(pane.width - INSETS.right - (shown.x + shown.width));
    expect(shown.y + shown.height).toBeLessThanOrEqual(pane.height - INSETS.bottom);
  });

  it("shrinks large content to fit when the limit allows", () => {
    const bounds = rect(0, 0, 4000, 1200);
    const v = frame(bounds, pane, { minZoom: 0.05, maxZoom: 1 });
    expect(v.zoom).toBeCloseTo((pane.width - INSETS.left - INSETS.right) / 4000);
    expect(isInView(bounds, v, pane)).toBe(true);
  });

  it("starts at the top-left when content cannot fit at the minimum zoom", () => {
    const v = frame(rect(200, 300, 4000, 3000), pane, { minZoom: READABLE_ZOOM, maxZoom: 1 });
    expect(v.zoom).toBe(READABLE_ZOOM);
    expect(v.x).toBeCloseTo(INSETS.left - 200 * READABLE_ZOOM);
    expect(v.y).toBeCloseTo(INSETS.top - 300 * READABLE_ZOOM);
  });

  it("keeps the anchor in view when the top-left would hide it", () => {
    const anchor = rect(3000, 0, 200, 48);
    const v = frame(rect(0, 0, 4000, 3000), pane, { minZoom: READABLE_ZOOM, maxZoom: 1, anchor });
    expect(isInView(anchor, v, pane)).toBe(true);
  });
});

/** The opening viewport of a diagram that has something in it. */
function opening(all: ReturnType<typeof rect>[], targets: ReturnType<typeof rect>[]) {
  const viewport = openingViewport(all, targets, pane);
  if (!viewport) throw new Error("nothing to frame");
  return viewport;
}

describe("openingViewport", () => {
  it("shows a small diagram whole, at no more than 100%", () => {
    const diagram = rect(0, 0, 600, 300);
    const v = opening([diagram], []);
    expect(v.zoom).toBe(1);
    expect(isInView(diagram, v, pane)).toBe(true);
  });

  it("opens a large plan on its changes at a readable zoom", () => {
    const all = [rect(0, 0, 5000, 3000)];
    const changes = [rect(3200, 2000, 200, 48), rect(3500, 2100, 200, 48)];
    const v = opening(all, changes);
    expect(v.zoom).toBeGreaterThanOrEqual(READABLE_ZOOM);
    for (const change of changes) expect(isInView(change, v, pane)).toBe(true);
  });

  it("keeps the first change in view when the changes are spread too far apart", () => {
    const all = [rect(0, 0, 9000, 6000)];
    const first = rect(8000, 100, 200, 48);
    const v = opening(all, [first, rect(100, 5000, 200, 48)]);
    expect(v.zoom).toBe(READABLE_ZOOM);
    expect(isInView(first, v, pane)).toBe(true);
  });

  it("opens a large state at the top-left, never below the readable zoom", () => {
    const v = openingViewport([rect(0, 0, 5000, 3000)], [], pane);
    expect(v).toEqual({ x: INSETS.left, y: INSETS.top, zoom: READABLE_ZOOM });
  });

  it("has nothing to frame in an empty diagram", () => {
    expect(openingViewport([], [], pane)).toBeUndefined();
    expect(union([])).toBeUndefined();
  });
});

describe("zoomAround", () => {
  it("keeps the rectangle's centre where it was on screen", () => {
    const card = rect(1000, 600, 200, 48);
    const before = { x: -120, y: -40, zoom: 0.3 };
    const after = zoomAround(card, before, READABLE_ZOOM);
    const centre = (v: typeof before) => ({ x: (card.x + 100) * v.zoom + v.x, y: (card.y + 24) * v.zoom + v.y });
    expect(after.zoom).toBe(READABLE_ZOOM);
    expect(centre(after).x).toBeCloseTo(centre(before).x);
    expect(centre(after).y).toBeCloseTo(centre(before).y);
  });
});
