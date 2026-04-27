import { test, expect } from "@playwright/test";
import { quickLogin, loginViaUi, signupViaUi, uniqueEmail, waitForAppReady, ADMIN_EMAIL, ADMIN_PASSWORD, MANAGER_EMAIL, AGENT_EMAIL, DEMO_PASSWORD } from "../fixtures/helpers";

test.describe("Authentication", () => {
  test("login page renders with tabs", async ({ page }) => {
    await page.goto("/login");
    await expect(page.getByTestId("auth-tabs")).toBeVisible();
    await expect(page.getByTestId("tab-login")).toBeVisible();
    await expect(page.getByTestId("tab-register")).toBeVisible();
  });

  test("quick-login cards visible on Sign In tab", async ({ page }) => {
    await page.goto("/login");
    await expect(page.getByTestId("quick-login-admin")).toBeVisible();
    await expect(page.getByTestId("quick-login-manager")).toBeVisible();
    await expect(page.getByTestId("quick-login-agent")).toBeVisible();
  });

  test("admin quick-login reaches dashboard", async ({ page }) => {
    await quickLogin(page, "admin");
    await expect(page).toHaveURL(/\/dashboard/);
  });

  test("manager quick-login reaches dashboard", async ({ page }) => {
    await quickLogin(page, "manager");
    await expect(page).toHaveURL(/\/dashboard/);
  });

  test("agent quick-login reaches dashboard", async ({ page }) => {
    await quickLogin(page, "agent");
    await expect(page).toHaveURL(/\/dashboard/);
  });

  test("login with wrong password shows error", async ({ page }) => {
    await page.goto("/login");
    await page.getByTestId("input-email").fill(ADMIN_EMAIL);
    await page.getByTestId("input-password").fill("wrongpassword");
    await page.getByTestId("submit-auth-button").click();
    // Should stay on login page (not redirect)
    await expect(page).toHaveURL(/\/login/);
  });

  test("forgot password link navigates", async ({ page }) => {
    await page.goto("/login");
    await page.getByTestId("forgot-password-link").click();
    await expect(page).toHaveURL(/\/forgot-password/);
  });

  test("logout redirects to login", async ({ page }) => {
    await quickLogin(page, "admin");
    await page.getByTestId("logout-button").click();
    await expect(page).toHaveURL(/\/login/);
  });

  test("register new user", async ({ page }) => {
    const email = uniqueEmail("reg");
    await signupViaUi(page, "Test User", email, "TestPass123");
    await expect(page).toHaveURL(/\/dashboard/);
  });

  test("unauthenticated user redirected to login", async ({ page }) => {
    await page.goto("/dashboard");
    await expect(page).toHaveURL(/\/login/);
  });
});
