import { test, expect } from "@playwright/test";
import { quickLogin, waitForAppReady, dismissToasts } from "../fixtures/helpers";

test.describe("Leads Page", () => {
  test.beforeEach(async ({ page }) => {
    await quickLogin(page, "admin");
    await page.goto("/leads");
    await waitForAppReady(page);
  });

  test("shows search and filter controls", async ({ page }) => {
    await expect(page.getByTestId("leads-search")).toBeVisible();
    await expect(page.getByTestId("leads-status-filter")).toBeVisible();
    await expect(page.getByTestId("leads-source-filter")).toBeVisible();
  });

  test("shows add lead and CSV import buttons", async ({ page }) => {
    await expect(page.getByTestId("add-lead-btn")).toBeVisible();
    await expect(page.getByTestId("csv-import-btn")).toBeVisible();
  });

  test("lead rows are clickable and navigate to detail", async ({ page }) => {
    const firstRow = page.locator("[data-testid^='lead-row-']").first();
    // Only test if leads exist (seed data loaded)
    if (await firstRow.isVisible()) {
      await firstRow.click();
      await expect(page).toHaveURL(/\/leads\/.+/);
    }
  });

  test("can open add lead modal and see form fields", async ({ page }) => {
    await page.getByTestId("add-lead-btn").click();
    await expect(page.getByTestId("new-lead-name")).toBeVisible();
    await expect(page.getByTestId("new-lead-email")).toBeVisible();
    await expect(page.getByTestId("save-lead-btn")).toBeVisible();
  });
});

test.describe("Lead Detail", () => {
  test.beforeEach(async ({ page }) => {
    await quickLogin(page, "admin");
    await page.goto("/leads");
    await waitForAppReady(page);
  });

  test("lead detail shows status select and delete button for admin", async ({ page }) => {
    const firstRow = page.locator("[data-testid^='lead-row-']").first();
    if (await firstRow.isVisible()) {
      await firstRow.click();
      await expect(page.getByTestId("lead-status-select")).toBeVisible();
      await expect(page.getByTestId("delete-lead-btn")).toBeVisible();
    }
  });

  test("lead detail shows AI score card", async ({ page }) => {
    const firstRow = page.locator("[data-testid^='lead-row-']").first();
    if (await firstRow.isVisible()) {
      await firstRow.click();
      await expect(page.getByTestId("score-lead-btn")).toBeVisible();
    }
  });

  test("lead detail shows reassign select for admin", async ({ page }) => {
    const firstRow = page.locator("[data-testid^='lead-row-']").first();
    if (await firstRow.isVisible()) {
      await firstRow.click();
      await expect(page.getByTestId("reassign-select")).toBeVisible();
    }
  });

  test("lead detail shows linked properties card", async ({ page }) => {
    const firstRow = page.locator("[data-testid^='lead-row-']").first();
    if (await firstRow.isVisible()) {
      await firstRow.click();
      await expect(page.getByTestId("linked-properties-card")).toBeVisible();
    }
  });

  test("back button navigates to leads list", async ({ page }) => {
    const firstRow = page.locator("[data-testid^='lead-row-']").first();
    if (await firstRow.isVisible()) {
      await firstRow.click();
      await page.getByTestId("back-to-leads").click();
      await expect(page).toHaveURL(/\/leads$/);
    }
  });
});

test.describe("Lead Detail - Agent Role", () => {
  test("agent cannot see delete button", async ({ page }) => {
    await quickLogin(page, "agent");
    await page.goto("/leads");
    await waitForAppReady(page);
    const firstRow = page.locator("[data-testid^='lead-row-']").first();
    if (await firstRow.isVisible()) {
      await firstRow.click();
      await expect(page.getByTestId("delete-lead-btn")).not.toBeVisible();
    }
  });
});
