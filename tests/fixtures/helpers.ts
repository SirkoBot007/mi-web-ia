import { APIRequestContext, Page, expect } from "@playwright/test";

export const API_BASE = "http://127.0.0.1:8001";
export const ADMIN_EMAIL = "admin@propnex.com";
export const ADMIN_PASSWORD = "admin123";
export const MANAGER_EMAIL = "manager@propnex.com";
export const AGENT_EMAIL = "agent1@propnex.com";
export const DEMO_PASSWORD = "admin123";

/** Wait for CRM app to be ready (Layout sidebar rendered). */
export async function waitForAppReady(page: Page) {
  await page.waitForLoadState("domcontentloaded");
  // Wait for sidebar or main content — Layout.tsx renders these
  await expect(page.getByTestId("main-content").or(page.getByTestId("sidebar-collapse-btn"))).toBeVisible({ timeout: 10000 });
}

/** Quick-login via the demo cards on the login page. */
export async function quickLogin(page: Page, role: "admin" | "manager" | "agent") {
  await page.goto("/login", { waitUntil: "domcontentloaded" });
  await page.getByTestId(`quick-login-${role}`).click();
  await page.waitForURL("**/dashboard", { timeout: 10000 });
  await waitForAppReady(page);
}

/** Log in via the login form. */
export async function loginViaUi(page: Page, email: string, password: string) {
  await page.goto("/login", { waitUntil: "domcontentloaded" });
  await page.getByTestId("tab-login").click();
  await page.getByTestId("input-email").fill(email);
  await page.getByTestId("input-password").fill(password);
  await page.getByTestId("submit-auth-button").click();
  await page.waitForURL("**/dashboard", { timeout: 10000 });
}

/** Register a new user via the UI. */
export async function signupViaUi(page: Page, name: string, email: string, password: string) {
  await page.goto("/login", { waitUntil: "domcontentloaded" });
  await page.getByTestId("tab-register").click();
  await page.getByTestId("input-name").fill(name);
  await page.getByTestId("input-email").fill(email);
  await page.getByTestId("input-password").fill(password);
  await page.getByTestId("submit-auth-button").click();
  await page.waitForURL("**/dashboard", { timeout: 10000 });
}

/** Log in via API, returns JWT token. */
export async function loginViaApi(api: APIRequestContext, email: string, password: string): Promise<string> {
  const res = await api.post(`${API_BASE}/api/auth/login`, {
    data: { email, password },
  });
  expect(res.ok()).toBeTruthy();
  const body = await res.json();
  return body.access_token || body.token;
}

/** Inject JWT into localStorage and reload. */
export async function setAuthToken(page: Page, token: string) {
  await page.evaluate((t) => localStorage.setItem("token", t), token);
}

/** Log in via API + inject token, then navigate to a path. */
export async function loginAndGo(page: Page, api: APIRequestContext, email: string, password: string, path: string) {
  const token = await loginViaApi(api, email, password);
  await page.goto("/login", { waitUntil: "domcontentloaded" });
  await setAuthToken(page, token);
  await page.goto(path, { waitUntil: "domcontentloaded" });
  await waitForAppReady(page);
}

/** Dismiss toast overlays. */
export async function dismissToasts(page: Page) {
  await page.addLocatorHandler(
    page.locator("[data-sonner-toast], [role='status'].toast"),
    async () => {
      const close = page.locator("[data-sonner-toast] [data-close], [data-sonner-toast] button[aria-label='Close']");
      await close.first().click({ timeout: 2000 }).catch(() => {});
    },
    { times: 10, noWaitAfter: true },
  );
}

/** Generate a unique email. */
export function uniqueEmail(prefix = "test") {
  return `${prefix}.${Date.now()}.${Math.random().toString(36).slice(2, 7)}@example.com`;
}
