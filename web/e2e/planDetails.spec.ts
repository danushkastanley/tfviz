import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { expect, test } from "@playwright/test";
import { REPORTS, fileUrl } from "./paths";

const canaries = readFileSync(fileURLToPath(new URL("../../testdata/canaries.txt", import.meta.url)), "utf8")
  .split("\n")
  .map((line) => line.trim())
  .filter((line) => line && !line.startsWith("#"));

test.beforeEach(async ({ page }) => {
  await page.context().route(/^(?!file:)/, (route) => route.abort());
  await page.goto(fileUrl(REPORTS.helper));
});

test("the overview lists warnings, drift, output changes and failing checks", async ({ page }) => {
  const overview = page.getByRole("complementary", { name: "Inspector", exact: true });
  await expect(overview.getByRole("heading", { name: "Things to know" })).toBeVisible();
  await expect(overview).toContainText("sections tfviz does not read yet: future_section");
  await expect(overview).toContainText("3 resources have changed since the last apply. 2 are part of this plan");
  await expect(overview.locator("li").filter({ hasText: "db_password" })).toContainText("Added · sensitive");
  await expect(overview.locator("li").filter({ hasText: "check.health" })).toContainText("Check block · failed");
  await expect(overview).toContainText("Output values are never read into a report.");
  await expect(page.getByRole("list", { name: "Change summary" })).toContainText("3 drifted");
  await expect(page.getByRole("list", { name: "Change summary" })).toContainText("2 checks failing");
});

test("helper resources sit in their own group and show no details", async ({ page }) => {
  await expect(page.locator(".group-supporting")).toContainText("Supporting resources");
  await expect(page.locator(".group-unplaced")).toHaveCount(0);
  await expect(page.getByText("1 of 4 resources fully supported · 3 helper resources")).toBeVisible();
  await page.getByRole("button", { name: /^db\b/ }).first().click();
  const inspector = page.getByRole("complementary", { name: "Inspector: db" });
  await expect(inspector).toContainText("A helper resource.");
  await expect(inspector.getByRole("heading", { name: "Details" })).toHaveCount(0);
});

test("a forgotten replacement and drift are explained in the inspector", async ({ page }) => {
  await page.getByRole("button", { name: /^release\b/ }).first().click();
  await expect(page.getByRole("complementary", { name: "Inspector: release" })).toContainText("removed from state and left in place, not destroyed");
  await page.getByLabel("Show").selectOption({ label: "Changed outside Terraform" });
  await expect(page.locator("button[data-resource]")).toHaveCount(2);
  await page.getByRole("button", { name: /helper-main-2/ }).first().click();
  await expect(page.getByRole("complementary", { name: "Inspector: helper-main-2" })).toContainText("Changed outside Terraform since the last apply.");
});

test("no planted value reaches the page", async ({ page }) => {
  await page.getByLabel("Show").selectOption("all");
  const html = await page.content();
  for (const canary of canaries) expect(html).not.toContain(canary);
});

test.describe("without JavaScript", () => {
  test.use({ javaScriptEnabled: false });

  test("the static summary lists drift, output changes and failing checks", async ({ page }) => {
    const summary = page.locator("#static-summary");
    await expect(summary).toContainText("3 resources changed outside Terraform since the last apply");
    await expect(summary).toContainText("Output db_password is added (sensitive)");
    await expect(summary).toContainText("Check check.health failed");
  });
});
