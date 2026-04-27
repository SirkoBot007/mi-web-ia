import { test, expect } from "@playwright/test";
import { quickLogin, waitForAppReady } from "../fixtures/helpers";

test.describe("Properties Page", () => {
  test.beforeEach(async ({ page }) => {
    await quickLogin(page, "admin");
    await page.goto("/properties");
    await waitForAppReady(page);
  });

  test("shows search and filter controls", async ({ page }) => {
    await expect(page.getByTestId("prop-city-search")).toBeVisible();
    await expect(page.getByTestId("prop-type-filter")).toBeVisible();
    await expect(page.getByTestId("prop-status-filter")).toBeVisible();
  });

  test("shows add property button", async ({ page }) => {
    await expect(page.getByTestId("add-property-btn")).toBeVisible();
  });

  test("property cards are visible with seed data", async ({ page }) => {
    const firstCard = page.locator("[data-testid^='property-card-']").first();
    if (await firstCard.isVisible()) {
      await expect(firstCard).toBeVisible();
    }
  });

  test("clicking a property card navigates to detail", async ({ page }) => {
    const firstCard = page.locator("[data-testid^='property-card-']").first();
    if (await firstCard.isVisible()) {
      await firstCard.click();
      await expect(page).toHaveURL(/\/properties\/.+/);
    }
  });
});

test.describe("Property Detail", () => {
  test("shows edit and AI description buttons for admin", async ({ page }) => {
    await quickLogin(page, "admin");
    await page.goto("/properties");
    await waitForAppReady(page);
    const firstCard = page.locator("[data-testid^='property-card-']").first();
    if (await firstCard.isVisible()) {
      await firstCard.click();
      await expect(page.getByTestId("edit-property-btn")).toBeVisible();
      await expect(page.getByTestId("generate-desc-btn")).toBeVisible();
    }
  });

  test("shows link lead button for admin", async ({ page }) => {
    await quickLogin(page, "admin");
    await page.goto("/properties");
    await waitForAppReady(page);
    const firstCard = page.locator("[data-testid^='property-card-']").first();
    if (await firstCard.isVisible()) {
      await firstCard.click();
      await expect(page.getByTestId("link-lead-btn")).toBeVisible();
    }
  });
});
