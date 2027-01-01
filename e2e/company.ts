import crypto from "crypto";
import { expect, Page } from "@playwright/test";
import { E2E } from "../playwright.config";
import { latestEmail, uniqueEmail } from "./helpers";

// A new company, its Owner signed in on this page's browser, made through the
// API: the sign-up form has its own tests.
export const COMPANY_PASSWORD = "Str0ng!Passw0rd";
export const api = (path: string) => `${E2E.apiUrl}/api/v1${path}`;

export const post = async (page: Page, path: string, data: unknown) => {
  const res = await page.request.post(api(path), { headers: { "Idempotency-Key": crypto.randomUUID() }, data: data as object });
  expect(res.ok(), `${path}: ${res.status()}`).toBe(true);
  return (await res.json()).data;
};

export const newCompany = async (page: Page, organizationName = "Palm Grove Homes") => {
  const email = uniqueEmail("setup");
  await post(page, "/auth/sign-up", { organizationName, country: "NG", currency: "NGN", timezone: "Africa/Lagos", firstName: "Ada", lastName: "Obi", email, password: COMPANY_PASSWORD, confirmPassword: COMPANY_PASSWORD });
  await post(page, "/auth/verify-email", { email, otp: (await latestEmail(page.request, email)).code });
  return email;
};

export const addEstate = async (page: Page, name: string) => (await post(page, "/estates", { name })).estate.id as string;
export const addPlots = async (page: Page, estateId: string, labels: string[]) =>
  (await post(page, "/units/many", { estateId, units: labels.map((label) => ({ label, type: "plot", size: { value: 500, unit: "sqm" }, priceMinor: 15_000_000_00 })) })).added as number;
export const addPlan = (page: Page, estateId: string) =>
  post(page, "/payment-plans", { estateId, name: "12 months", depositType: "percent", depositBasisPoints: 3000, instalmentCount: 12, instalmentAmountRule: "equal_split" });
