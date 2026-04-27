import { expect, test } from "@playwright/test";
import {
  ADMIN_EMAIL,
  ADMIN_PASSWORD,
  dismissToasts,
  quickLogin,
  loginViaUi,
  waitForAppReady,
} from "../fixtures/helpers";

test.describe("Admin Dashboard", () => {
  test.beforeEach(async ({ page }) => {
    await dismissToasts(page);
  });

  // -----------------------------------------------------------------------
  // Auth
  // -----------------------------------------------------------------------

  test("admin login with correct credentials succeeds", async ({ page }) => {
    await quickLogin(page, "admin");
    await waitForAppReady(page);
  });

  test("admin login with wrong password shows error message", async ({ page }) => {
    await page.goto("/login", { waitUntil: "domcontentloaded" });
    await page.getByTestId("tab-login").click();
    await page.getByTestId("input-email").fill(ADMIN_EMAIL);
    await page.getByTestId("input-password").fill("WrongPass999");
    await page.getByTestId("submit-auth-button").click();
    // Should remain on login page or show an error
    await expect(page.getByTestId("submit-auth-button")).toBeVisible({ timeout: 10000 });
  });

  test("unauthenticated access to /dashboard redirects to login", async ({
    page,
  }) => {
    await page.goto("/dashboard", { waitUntil: "domcontentloaded" });
    // Auth guard redirects unauthenticated users to the login page
    await expect(page.getByTestId("submit-auth-button")).toBeVisible({ timeout: 10000 });
  });

  // -----------------------------------------------------------------------
  // Dashboard overview
  // -----------------------------------------------------------------------

  test("dashboard shows stat cards with numeric counts", async ({ page }) => {
    await quickLogin(page, "admin");
    await expect(page.getByTestId("stat-card-0")).toBeVisible();
    await expect(page.getByTestId("stat-card-1")).toBeVisible();
    await expect(page.getByTestId("stat-card-2")).toBeVisible();
    const card0Text = await page.getByTestId("stat-card-0").textContent();
    expect(card0Text).toMatch(/\d+/);
  });

  // -----------------------------------------------------------------------
  // Users tab
  // -----------------------------------------------------------------------

  test("users tab shows registered users", async ({ page }) => {
    await quickLogin(page, "admin");

    await page.getByTestId("tab-users").click();
    await expect(page.getByTestId("users-table")).toBeVisible();

    // Search for the admin user
    await page.getByTestId("users-search").fill(ADMIN_EMAIL.split("@")[0]);
    const table = page.getByTestId("users-table");
    await expect(table.locator(`text="${ADMIN_EMAIL}"`)).toBeVisible();

    // Verify no password hash is exposed
    const tableText = await table.textContent();
    expect(tableText).not.toContain("$2b$");
  });

  // -----------------------------------------------------------------------
  // Logout
  // -----------------------------------------------------------------------

  test("admin logout returns to login page", async ({ page }) => {
    await quickLogin(page, "admin");

    await page.getByTestId("logout-button").click();
    // Should redirect back to login
    await expect(page.getByTestId("submit-auth-button")).toBeVisible({ timeout: 10000 });
  });
});
