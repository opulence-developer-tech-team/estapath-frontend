import path from "path";
import { expect, test } from "@playwright/test";
import { E2E } from "../playwright.config";
import { greeting, openMenu, SEEDED, signIn, watchErrors } from "./helpers";

// 17 §A4: the company's logo, address and registration number for receipts.
const FIXTURES = path.join(__dirname, "fixtures");

test("the Owner adds a logo, address and registration number, sees how they look, and takes them off", async ({ page }) => {
  const errors = watchErrors(page);
  await signIn(page, SEEDED.owner);
  await expect(page.getByRole("heading", { level: 1, name: greeting() })).toBeVisible({ timeout: 15_000 });
  await openMenu(page, "Company");
  const section = page.getByRole("region", { name: "On receipts and statements" });
  const preview = section.getByRole("group", { name: "How it will look" });

  await section.getByLabel("Logo", { exact: true }).setInputFiles(path.join(FIXTURES, "not-a-photo.jpg"));
  await expect(section.getByText("A logo must be a picture (JPEG, PNG or WebP).")).toBeVisible();
  await section.getByLabel("Logo", { exact: true }).setInputFiles(path.join(FIXTURES, "estate-layout-plan.png"));
  await expect(preview.getByRole("img", { name: /logo$/ })).toBeVisible();
  await expect(section.getByText("A logo must be a picture (JPEG, PNG or WebP).")).toHaveCount(0);

  await section.getByLabel("Address (optional)").fill("12 Admiralty Way, Lekki");
  await section.getByLabel("Company registration number (optional)").fill("RC 1234567");
  await expect(preview).toContainText("12 Admiralty Way, Lekki");
  await expect(preview).toContainText("RC 1234567");
  await section.getByRole("button", { name: "Save address and number" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Receipt details saved." })).toBeVisible();

  // Kept: read again from the server.
  await page.reload();
  await expect(section.getByLabel("Address (optional)")).toHaveValue("12 Admiralty Way, Lekki");
  await expect(preview.getByRole("img", { name: /logo$/ })).toBeVisible();
  await page.goto("/settings/activity");
  await expect(page.getByText(/the address on receipts is now 12 Admiralty Way, Lekki/).filter({ visible: true }).first()).toBeVisible();
  await expect(page.getByText(/a new logo on receipts/).filter({ visible: true }).first()).toBeVisible();

  // Back as it was, for the tests after this one.
  await openMenu(page, "Company");
  await section.getByRole("button", { name: "Take the logo off" }).click();
  await expect(preview.getByRole("img")).toHaveCount(0);
  await section.getByLabel("Address (optional)").fill("");
  await section.getByLabel("Company registration number (optional)").fill("");
  await section.getByRole("button", { name: "Save address and number" }).click();
  await expect.poll(async () => (await (await page.request.get(`${E2E.apiUrl}/api/v1/organizations/current`)).json()).data.organization).toMatchObject({ address: null, registrationNumber: null, logoId: null });
  expect(errors.filter((line) => !line.includes("415"))).toEqual([]);
});
