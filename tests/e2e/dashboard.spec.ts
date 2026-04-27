import { test, expect } from "@playwright/test";
import { quickLogin, waitForAppReady } from "../fixtures/helpers";

test.describe("Dashboard", () => {
  test.beforeEach(async ({ page }) => {
    await quickLogin(page, "admin");
  });

  test("shows 4 KPI stat cards", async ({ page }) => {
    await expect(page.getByTestId("stat-total-leads")).toBeVisible();
    await expect(page.getByTestId("stat-available-properties")).toBeVisible();
    await expect(page.getByTestId("stat-pipeline-value")).toBeVisible();
    await expect(page.getByTestId("stat-overdue-tasks")).toBeVisible();
  });

  test("demo tour banner visible", async ({ page }) => {
    await expect(page.getByTestId("demo-banner").or(page.getByTestId("restart-demo-btn"))).toBeVisible();
  });

  test("clicking Total Leads card navigates to /leads", async ({ page }) => {
    await page.getByTestId("stat-total-leads").click();
    await expect(page).toHaveURL(/\/leads/);
  });

  test("clicking Pipeline Value card navigates to /pipeline", async ({ page }) => {
    await page.getByTestId("stat-pipeline-value").click();
    await expect(page).toHaveURL(/\/pipeline/);
  });

  test("add lead button exists in recent leads section", async ({ page }) => {
    await expect(page.getByTestId("add-lead-btn")).toBeVisible();
  });
});

test.describe("Dashboard - Agent View", () => {
  test("agent sees role-scoped heading", async ({ page }) => {
    await quickLogin(page, "agent");
    // Agent dashboard should show "My Performance" not "Company Overview"
    await expect(page.locator("text=My Performance")).toBeVisible();
  });
});
