import { APIRequestContext, expect, Page } from "@playwright/test";
import { E2E } from "../playwright.config";

export const SEEDED = {
  owner: "owner@example.com",
  rep: "rep1@example.com",
  platformAdmin: "admin@example.com",
  password: E2E.seedPassword,
};

export const uniqueEmail = (prefix: string) => `${prefix}.${Date.now()}${Math.floor(Math.random() * 1000)}@example.com`;

// The latest code or link emailed to an address (test-support outbox).
export const latestEmail = async (request: APIRequestContext, email: string) => {
  const res = await request.get(`${E2E.apiUrl}/api/v1/test-support/outbox`, { params: { email } });
  expect(res.ok()).toBeTruthy();
  return (await res.json()).data as { code: string | null; link: string | null };
};

export const signIn = async (page: Page, email: string, password = SEEDED.password) => {
  await page.goto("/sign-in");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
};

// The dashboard's greeting (P3-UI): "Good morning, Ada", or afternoon or
// evening by the organisation's clock. Without a name: anyone's.
export const greeting = (firstName?: string) =>
  new RegExp(`^Good (morning|afternoon|evening), ${firstName ? firstName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "$" : ""}`);
