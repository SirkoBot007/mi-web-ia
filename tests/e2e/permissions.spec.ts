import { test, expect } from "@playwright/test";
import { quickLogin, waitForAppReady } from "../fixtures/helpers";

test.describe("RBAC Permissions", () => {
  test("admin sees all sidebar nav items", async ({ page }) => {
    await quickLogin(page, "admin");
    const navItems = page.locator("[data-testid^='nav-']");
    const count = await navItems.count();
    // Admin should see 10+ items (dashboard, leads, properties, pipeline, tasks, activities, workflows, team, feed-connector, settings, admin)
    expect(count).toBeGreaterThanOrEqual(10);
  });

  test("manager sees fewer nav items than admin", async ({ page }) => {
    await quickLogin(page, "manager");
    const navItems = page.locator("[data-testid^='nav-']");
    const count = await navItems.count();
    // Manager should see ~8 items (no settings, feed-connector, admin)
    expect(count).toBeLessThanOrEqual(9);
    expect(count).toBeGreaterThanOrEqual(6);
  });

  test("agent sees minimal nav items", async ({ page }) => {
    await quickLogin(page, "agent");
    const navItems = page.locator("[data-testid^='nav-']");
    const count = await navItems.count();
    // Agent should see ~6 items (dashboard, leads, properties, pipeline, tasks, activities)
    expect(count).toBeLessThanOrEqual(7);
  });

  test("agent redirected from /settings to /dashboard", async ({ page }) => {
    await quickLogin(page, "agent");
    await page.goto("/settings");
    await expect(page).toHaveURL(/\/dashboard/);
  });

  test("agent redirected from /admin to /dashboard", async ({ page }) => {
    await quickLogin(page, "agent");
    await page.goto("/admin");
    await expect(page).toHaveURL(/\/dashboard/);
  });

  test("agent redirected from /feed-connector to /dashboard", async ({ page }) => {
    await quickLogin(page, "agent");
    await page.goto("/feed-connector");
    await expect(page).toHaveURL(/\/dashboard/);
  });

  test("manager can access /workflows", async ({ page }) => {
    await quickLogin(page, "manager");
    await page.goto("/workflows");
    await waitForAppReady(page);
    await expect(page).toHaveURL(/\/workflows/);
  });

  test("manager cannot access /settings", async ({ page }) => {
    await quickLogin(page, "manager");
    await page.goto("/settings");
    await expect(page).toHaveURL(/\/dashboard/);
  });
});
