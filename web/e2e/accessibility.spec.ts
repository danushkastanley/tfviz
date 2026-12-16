import { expect, test } from "@playwright/test";
import { REPORTS, fileUrl } from "./paths";

test.beforeEach(async ({ page }) => {
  await page.context().route(/^(?!file:)/, (route) => route.abort());
});

test("changes can be reviewed with the keyboard alone", async ({ page, browserName }) => {
  await page.goto(fileUrl(REPORTS.sample));
  await page.getByPlaceholder("Search resources").focus();
  await page.keyboard.type("review");
  if (browserName === "chromium") {
    // Firefox and Safari on macOS move Tab between text fields only unless
    // full keyboard access is enabled, so tab order is checked in Chromium.
    await page.keyboard.press("Tab"); // Show
    await page.keyboard.press("Tab"); // Domain
    await page.keyboard.press("Tab"); // first resource
  } else {
    await page.locator("button[data-resource]").first().focus();
  }
  await expect(page.locator("button[data-resource]:focus")).toHaveCount(1);
  await page.keyboard.press("ArrowDown");
  const second = page.locator("button[data-resource]:focus");
  const label = (await second.locator(".resource-list__label").innerText()).trim();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("complementary", { name: `Inspector: ${label}` })).toBeVisible();
});

test("the relationship trace stops when reduced motion is preferred", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(fileUrl(REPORTS.sample));
  await page.getByRole("button", { name: /review-events/ }).first().click();
  const pulse = page.locator(".trace-edge__pulse").first();
  await expect(pulse).toBeAttached();
  expect(await pulse.evaluate((el) => getComputedStyle(el).animationDuration)).toBe("0s");
});

test("the reduce-motion control stops the trace too", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto(fileUrl(REPORTS.sample));
  await page.getByRole("checkbox", { name: "Reduce motion" }).check();
  await page.getByRole("button", { name: /review-events/ }).first().click();
  const pulse = page.locator(".trace-edge__pulse").first();
  await expect(pulse).toBeAttached();
  expect(await pulse.evaluate((el) => getComputedStyle(el).animationDuration)).toBe("0s");
});

test("controls have accessible names and the page has landmarks", async ({ page }) => {
  await page.goto(fileUrl(REPORTS.sample));
  await expect(page.locator(".react-flow__node").first()).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Resources" })).toBeVisible();
  await expect(page.getByRole("main", { name: "Diagram" })).toBeVisible();
  await expect(page.getByRole("complementary", { name: "Inspector" })).toBeVisible();
  const unnamed = await page.evaluate(() =>
    [...document.querySelectorAll("button, select, input")]
      .filter((el) => {
        const named = el.getAttribute("aria-label") || (el as HTMLElement).innerText?.trim() || el.closest("label")?.innerText.trim() || el.getAttribute("placeholder") || el.getAttribute("title");
        return !named;
      })
      .map((el) => el.outerHTML.slice(0, 80)),
  );
  expect(unnamed).toEqual([]);
});

test("cards on the canvas can be selected and cleared from the keyboard", async ({ page }) => {
  await page.goto(fileUrl(REPORTS.sample));
  const card = page.locator(".resource-card").filter({ hasText: "review-db" }).first();
  await expect(card).toHaveAttribute("role", "button");
  await expect(card).toHaveAccessibleName("review-db, aws_security_group, Modified");
  await card.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("complementary", { name: "Inspector: review-db" })).toBeVisible();
  await expect(card).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("status")).toHaveText("Selected review-db, aws_security_group, Modified.");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("complementary", { name: "Inspector", exact: true })).toBeVisible();
  await expect(page.getByRole("status")).toHaveText("");

  // A group that is itself a resource is reachable too.
  const vpc = page.getByRole("button", { name: /^VPC review-platform,/ });
  await vpc.focus();
  await page.keyboard.press("Space");
  await expect(page.getByRole("complementary", { name: "Inspector: review-platform" })).toBeVisible();
});

test("keyboard focus brings an off-screen card into view", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(fileUrl(REPORTS.sample));
  await expect(page.locator(".react-flow__node").first()).toBeVisible();
  // Pan far enough that every card is off screen, then tab back in.
  await page.locator(".resource-card").first().focus();
  for (let i = 0; i < 30; i++) await page.keyboard.press("ArrowLeft");
  const card = page.locator(".resource-card").filter({ hasText: "review-db" }).first();
  await expect(card).not.toBeInViewport();
  await page.locator(".resource-card").first().blur();
  await page.keyboard.press("Tab");
  await page.evaluate(() => (document.querySelector('.resource-card[aria-label^="review-db"]') as HTMLElement).focus({ focusVisible: true } as FocusOptions));
  await expect(card).toBeInViewport();
  // The canvas wrapper itself must not have been scrolled by the browser.
  expect(await page.locator(".react-flow").evaluate((el) => [el.scrollLeft, el.scrollTop])).toEqual([0, 0]);
});

test("the canvas can be moved and zoomed from the keyboard", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(fileUrl(REPORTS.sample));
  const transform = () => page.locator(".react-flow__viewport").evaluate((el) => (el as HTMLElement).style.transform);
  await page.locator(".resource-card").first().focus();
  const start = await transform();
  await page.keyboard.press("ArrowRight");
  await expect.poll(transform).not.toBe(start);
  await page.keyboard.press("0");
  const zoom = () => page.locator(".canvas-toolbar__zoom").innerText();
  const fitted = await zoom();
  await page.keyboard.press("+");
  await expect.poll(zoom).not.toBe(fitted);
});

test("the shortcut list opens from the toolbar and Escape closes only the list", async ({ page }) => {
  await page.goto(fileUrl(REPORTS.sample));
  await page.getByRole("button", { name: /review-events/ }).first().click();
  const toggle = page.getByRole("button", { name: "Keyboard shortcuts" });
  await toggle.click();
  const list = page.getByRole("region", { name: "Keyboard shortcuts" });
  await expect(list).toBeVisible();
  await expect(list).toContainText("Clear the selection");
  await expect(toggle).toHaveAttribute("aria-expanded", "true");
  await page.keyboard.press("Escape");
  await expect(list).toHaveCount(0);
  await expect(page.getByRole("complementary", { name: "Inspector: review-events" })).toBeVisible();

  // A click elsewhere closes it too.
  await toggle.click();
  await expect(list).toBeVisible();
  await page.getByPlaceholder("Search resources").click();
  await expect(list).toHaveCount(0);
});
