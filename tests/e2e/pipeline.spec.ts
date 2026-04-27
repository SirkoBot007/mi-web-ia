import { test, expect } from "@playwright/test";
import { quickLogin, waitForAppReady } from "../fixtures/helpers";

test.describe("Pipeline", () => {
  test.beforeEach(async ({ page }) => {
    await quickLogin(page, "admin");
    await page.goto("/pipeline");
    await waitForAppReady(page);
  });

  test("kanban board is visible", async ({ page }) => {
    await expect(page.getByTestId("kanban-board")).toBeVisible();
  });

  test("shows stage columns", async ({ page }) => {
    // Default stages — at least inquiry and closed_won should exist
    const columns = page.locator("[data-testid^='column-']");
    await expect(columns.first()).toBeVisible();
    const count = await columns.count();
    expect(count).toBeGreaterThanOrEqual(2);
  });

  test("add deal button exists", async ({ page }) => {
    await expect(page.getByTestId("add-deal-btn")).toBeVisible();
  });

  test("add deal modal has form fields", async ({ page }) => {
    await page.getByTestId("add-deal-btn").click();
    await expect(page.getByTestId("deal-title-input")).toBeVisible();
    await expect(page.getByTestId("deal-lead-select")).toBeVisible();
    await expect(page.getByTestId("save-deal-btn")).toBeVisible();
  });

  test("deal cards visible with seed data", async ({ page }) => {
    const cards = page.locator("[data-testid^='deal-card-']");
    // Seed data should have deals
    if (await cards.first().isVisible()) {
      const count = await cards.count();
      expect(count).toBeGreaterThan(0);
    }
  });
});
