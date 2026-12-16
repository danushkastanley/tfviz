import { expect, test } from "@playwright/test";
import { REPORTS, fileUrl } from "./paths";

test.beforeEach(async ({ page }) => {
  await page.context().route(/^(?!file:)/, (route) => route.abort());
});

test("the address follows the selection, structure and view, and restores them", async ({ page, context }) => {
  await page.goto(fileUrl(REPORTS.sample));
  await expect(page.locator(".react-flow__node").first()).toBeVisible();
  expect(new URL(page.url()).hash).toBe("");

  await page.getByRole("button", { name: /review-events/ }).first().click();
  await page.getByRole("radio", { name: "Modules" }).click();
  await page.getByRole("radio", { name: "After" }).click();
  await expect.poll(() => new URL(page.url()).hash).toMatch(/^#r=r\d+&by=modules&view=after$/);

  // The link names the resource by its ID in the report, never by address or name.
  const link = page.url();
  expect(decodeURIComponent(new URL(link).hash)).not.toMatch(/review|events|msk|module\./i);

  const other = await context.newPage();
  await other.goto(link);
  await expect(other.getByRole("complementary", { name: "Inspector: review-events" })).toBeVisible();
  await expect(other.getByRole("radio", { name: "Modules" })).toBeChecked();
  await expect(other.getByRole("radio", { name: "After" })).toBeChecked();
  await expect(other.locator(".resource-card.is-selected")).toBeInViewport();
});

test("clearing the selection clears it from the address", async ({ page }) => {
  await page.goto(fileUrl(REPORTS.sample));
  await page.getByRole("button", { name: /review-events/ }).first().click();
  await expect.poll(() => new URL(page.url()).hash).toMatch(/^#r=r\d+$/);
  await page.keyboard.press("Escape");
  await expect.poll(() => new URL(page.url()).hash).toBe("");
});

test("a fragment the report does not understand is ignored", async ({ page }) => {
  const problems: string[] = [];
  page.on("pageerror", (err) => problems.push(err.message));
  await page.goto(`${fileUrl(REPORTS.sample)}#r=r99999&by=%3Cscript%3E&view=nothing`);
  await expect(page.locator(".react-flow__node").first()).toBeVisible();
  await expect(page.getByRole("complementary", { name: "Inspector", exact: true })).toBeVisible();
  await expect(page.getByRole("radio", { name: "Architecture" })).toBeChecked();
  await expect(page.getByRole("radio", { name: "Changes" })).toBeChecked();
  expect(problems).toEqual([]);
});

test("a fragment pasted into an open report is followed", async ({ page }) => {
  await page.goto(fileUrl(REPORTS.sample));
  await page.getByRole("button", { name: /review-events/ }).first().click();
  await expect.poll(() => new URL(page.url()).hash).toMatch(/^#r=r\d+$/);
  const hash = new URL(page.url()).hash;
  await page.keyboard.press("Escape");
  await expect(page.getByRole("complementary", { name: "Inspector", exact: true })).toBeVisible();
  await page.evaluate((h) => {
    window.location.hash = h;
  }, hash);
  await expect(page.getByRole("complementary", { name: "Inspector: review-events" })).toBeVisible();
});
