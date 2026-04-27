import { test, expect } from "@playwright/test";
import { quickLogin, waitForAppReady, loginViaApi, API_BASE, ADMIN_EMAIL, ADMIN_PASSWORD } from "../fixtures/helpers";

test.describe("CRM Golden Path", () => {
  test("full workflow: login → leads → detail → pipeline → properties", async ({ page }) => {
    // Step 1: Admin quick-login
    await quickLogin(page, "admin");
    await expect(page).toHaveURL(/\/dashboard/);

    // Step 2: Navigate to leads
    await page.goto("/leads");
    await waitForAppReady(page);
    await expect(page.getByTestId("leads-search")).toBeVisible();

    // Step 3: Click first lead to see detail
    const firstLead = page.locator("[data-testid^='lead-row-']").first();
    if (await firstLead.isVisible()) {
      await firstLead.click();
      await expect(page).toHaveURL(/\/leads\/.+/);

      // Step 4: Verify lead detail components
      await expect(page.getByTestId("lead-status-select")).toBeVisible();
      await expect(page.getByTestId("score-lead-btn")).toBeVisible();
      await expect(page.getByTestId("linked-properties-card")).toBeVisible();

      // Step 5: Navigate back
      await page.getByTestId("back-to-leads").click();
      await expect(page).toHaveURL(/\/leads$/);
    }

    // Step 6: Check pipeline
    await page.goto("/pipeline");
    await waitForAppReady(page);
    await expect(page.getByTestId("kanban-board")).toBeVisible();
    const dealCards = page.locator("[data-testid^='deal-card-']");
    if (await dealCards.first().isVisible()) {
      expect(await dealCards.count()).toBeGreaterThan(0);
    }

    // Step 7: Check properties
    await page.goto("/properties");
    await waitForAppReady(page);
    await expect(page.getByTestId("add-property-btn")).toBeVisible();
    const propCards = page.locator("[data-testid^='property-card-']");
    if (await propCards.first().isVisible()) {
      // Click first property
      await propCards.first().click();
      await expect(page).toHaveURL(/\/properties\/.+/);
      await expect(page.getByTestId("edit-property-btn")).toBeVisible();
    }

    // Step 8: Check tasks
    await page.goto("/tasks");
    await waitForAppReady(page);
    await expect(page.getByTestId("add-task-btn")).toBeVisible();

    // Step 9: Check settings loads (regression: process.env crash)
    await page.goto("/settings");
    await waitForAppReady(page);
    await expect(page.getByTestId("settings-tabs")).toBeVisible();
  });
});

test.describe("CRM Golden Path - Public Capture", () => {
  test("public capture form works without auth", async ({ page }) => {
    await page.goto("/capture");
    await expect(page.getByTestId("capture-form")).toBeVisible();
    await expect(page.getByTestId("capture-name")).toBeVisible();
    await expect(page.getByTestId("capture-email")).toBeVisible();
    await expect(page.getByTestId("capture-submit")).toBeVisible();
  });
});
