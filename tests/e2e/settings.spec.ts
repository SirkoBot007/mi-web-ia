import { test, expect } from "@playwright/test";
import { quickLogin, waitForAppReady } from "../fixtures/helpers";

test.describe("Settings Page", () => {
  test.beforeEach(async ({ page }) => {
    await quickLogin(page, "admin");
    await page.goto("/settings");
    await waitForAppReady(page);
  });

  test("settings page loads without error", async ({ page }) => {
    // Regression test: "process is not defined" crash
    await expect(page.getByTestId("settings-tabs")).toBeVisible();
  });

  test("all 9 tabs visible for admin", async ({ page }) => {
    await expect(page.getByTestId("tab-profile")).toBeVisible();
    await expect(page.getByTestId("tab-team")).toBeVisible();
    await expect(page.getByTestId("tab-general")).toBeVisible();
    await expect(page.getByTestId("tab-pipeline")).toBeVisible();
    await expect(page.getByTestId("tab-custom-fields")).toBeVisible();
    await expect(page.getByTestId("tab-ai")).toBeVisible();
    await expect(page.getByTestId("tab-lead-capture")).toBeVisible();
    await expect(page.getByTestId("tab-sources")).toBeVisible();
    await expect(page.getByTestId("tab-integrations")).toBeVisible();
  });

  test("profile tab shows name and save button", async ({ page }) => {
    await page.getByTestId("tab-profile").click();
    await expect(page.getByTestId("profile-name")).toBeVisible();
    await expect(page.getByTestId("save-profile-btn")).toBeVisible();
  });

  test("profile email is disabled", async ({ page }) => {
    await page.getByTestId("tab-profile").click();
    await expect(page.getByTestId("profile-email")).toBeDisabled();
  });

  test("general tab has currency select", async ({ page }) => {
    await page.getByTestId("tab-general").click();
    await expect(page.getByTestId("currency-select")).toBeVisible();
  });

  test("pipeline tab shows stages list", async ({ page }) => {
    await page.getByTestId("tab-pipeline").click();
    await expect(page.getByTestId("pipeline-stages-list")).toBeVisible();
    await expect(page.getByTestId("new-stage-input")).toBeVisible();
    await expect(page.getByTestId("add-stage-btn")).toBeVisible();
  });

  test("AI tab shows model select", async ({ page }) => {
    await page.getByTestId("tab-ai").click();
    await expect(page.getByTestId("ai-model-select")).toBeVisible();
  });

  test("lead capture tab shows URL and open button", async ({ page }) => {
    await page.getByTestId("tab-lead-capture").click();
    await expect(page.getByTestId("copy-capture-url-btn")).toBeVisible();
    await expect(page.getByTestId("open-capture-url-btn")).toBeVisible();
  });

  test("sources tab shows source list and add form", async ({ page }) => {
    await page.getByTestId("tab-sources").click();
    await expect(page.getByTestId("sources-list")).toBeVisible();
    await expect(page.getByTestId("new-source-input")).toBeVisible();
    await expect(page.getByTestId("save-sources-btn")).toBeVisible();
  });

  test("theme toggle buttons work", async ({ page }) => {
    await page.getByTestId("tab-profile").click();
    await expect(page.getByTestId("theme-light-btn")).toBeVisible();
    await expect(page.getByTestId("theme-dark-btn")).toBeVisible();
  });
});

test.describe("Settings - Agent Role", () => {
  test("agent does not see admin-only tabs", async ({ page }) => {
    await quickLogin(page, "agent");
    await page.goto("/settings");
    // Agent should be redirected since Settings is admin-only
    await expect(page).toHaveURL(/\/dashboard/);
  });
});
