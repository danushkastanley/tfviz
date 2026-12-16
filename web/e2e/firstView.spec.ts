import { expect, test, type Page } from "@playwright/test";
import { REPORTS, fileUrl } from "./paths";

/** Below this zoom, card labels are too small to read. */
const READABLE = 70;

async function open(page: Page, path: string) {
  await page.context().route(/^(?!file:)/, (route) => route.abort());
  // Instant moves keep the geometry checks free of animation timing.
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(fileUrl(path));
  await expect(page.locator(".react-flow__node").first()).toBeVisible();
}

const zoom = async (page: Page) => Number((await page.locator(".canvas-toolbar__zoom").innerText()).replace("%", ""));

/** How the diagram sits in the canvas: what is inside it and what the toolbar covers. */
function geometry(page: Page) {
  return page.evaluate(() => {
    const box = (el: Element) => el.getBoundingClientRect();
    const pane = box(document.querySelector(".react-flow") as Element);
    const toolbar = box(document.querySelector(".canvas-toolbar") as Element);
    const inside = (r: DOMRect) => r.left >= pane.left - 1 && r.right <= pane.right + 1 && r.top >= pane.top - 1 && r.bottom <= pane.bottom + 1;
    const covered = (r: DOMRect) => r.left < toolbar.right && r.right > toolbar.left && r.top < toolbar.bottom && r.bottom > toolbar.top;
    const nodes = [...document.querySelectorAll(".react-flow__node")].map(box);
    const changed = [...document.querySelectorAll(".resource-card:not(.tone-none):not(.tone-read)")].map(box);
    return {
      nodes: nodes.length,
      nodesInside: nodes.filter(inside).length,
      underToolbar: nodes.filter(covered).length,
      changed: changed.length,
      changedInside: changed.filter(inside).length,
    };
  });
}

test("a plan opens at a readable zoom on its changes", async ({ page }) => {
  await open(page, REPORTS.sample);
  expect(await zoom(page)).toBeGreaterThanOrEqual(READABLE);
  const view = await geometry(page);
  expect(view.changed).toBeGreaterThan(0);
  // The fixture's changes do not all fit at a readable size; most must.
  expect(view.changedInside).toBeGreaterThanOrEqual(Math.ceil(view.changed / 2));
});

test("a state report opens at a readable zoom", async ({ page }) => {
  await open(page, REPORTS.state);
  expect(await zoom(page)).toBeGreaterThanOrEqual(READABLE);
  expect((await geometry(page)).nodesInside).toBeGreaterThan(0);
});

test("a small report opens whole, at no more than 100%", async ({ page }) => {
  await open(page, REPORTS.helper);
  expect(await zoom(page)).toBeLessThanOrEqual(100);
  const view = await geometry(page);
  expect(view.nodesInside).toBe(view.nodes);
  expect(view.underToolbar).toBe(0);
});

for (const structure of ["Architecture", "Modules"]) {
  test(`fit shows the whole ${structure.toLowerCase()} diagram clear of the toolbar`, async ({ page }) => {
    await open(page, REPORTS.sample);
    await page.getByRole("radio", { name: structure }).click();
    await page.getByRole("button", { name: "Fit diagram to screen" }).click();
    await expect.poll(async () => (await geometry(page)).nodesInside).toBe((await geometry(page)).nodes);
    expect((await geometry(page)).underToolbar).toBe(0);
  });
}

test("a card too small to read becomes readable when clicked, without moving", async ({ page }) => {
  await open(page, REPORTS.sample);
  await page.getByRole("button", { name: "Fit diagram to screen" }).click();
  await expect.poll(() => zoom(page)).toBeLessThan(READABLE);
  const card = page.locator(".resource-card").filter({ hasText: "review-db" }).first();
  const centre = async () => {
    const box = await card.boundingBox();
    if (!box) throw new Error("card not found");
    return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  };
  const before = await centre();
  await card.click();
  await expect.poll(() => zoom(page)).toBe(READABLE);
  await expect(page.getByRole("complementary", { name: "Inspector: review-db" })).toBeVisible();
  const after = await centre();
  expect(Math.abs(after.x - before.x)).toBeLessThan(2);
  expect(Math.abs(after.y - before.y)).toBeLessThan(2);
});

test("selecting from the list brings the resource into view, clear of the toolbar", async ({ page }) => {
  await open(page, REPORTS.sample);
  await page.getByLabel("Show").selectOption("all");
  await page.getByRole("button", { name: /review-msk/ }).first().click();
  const selected = page.locator(".resource-card.is-selected");
  await expect(selected).toBeVisible();
  const state = await page.evaluate(() => {
    const box = (el: Element) => el.getBoundingClientRect();
    const card = box(document.querySelector(".resource-card.is-selected") as Element);
    const pane = box(document.querySelector(".react-flow") as Element);
    const toolbar = box(document.querySelector(".canvas-toolbar") as Element);
    return {
      inside: card.left >= pane.left && card.right <= pane.right && card.top >= pane.top && card.bottom <= pane.bottom,
      covered: card.left < toolbar.right && card.right > toolbar.left && card.top < toolbar.bottom && card.bottom > toolbar.top,
    };
  });
  expect(state).toEqual({ inside: true, covered: false });
});
