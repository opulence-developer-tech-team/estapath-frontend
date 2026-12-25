import fs from "node:fs";
import path from "node:path";
import { expect, test } from "@playwright/test";
import { DESIGN } from "./design.config";
import { axeViolations } from "./checks";
import { saveShot } from "../shotFile";

// UI-M C: the split-screen auth pages on each size, including the tablet's
// two layouts (the band used, and the narrower side panel for comparison),
// the password step and the staff sign-in with its own heading. Signed out,
// read only.
//   WALKTHROUGH_MODE=production DESIGN_SET=ui-m/auth npx playwright test -c e2e/design/design.config.ts

test("auth pages", async ({ page }, testInfo) => {
  const project = testInfo.project.name;
  const dir = path.join(DESIGN.outDir, project);
  fs.mkdirSync(dir, { recursive: true });
  const found: Record<string, string[]> = {};
  const shot = async (name: string) => {
    await page.evaluate(() => document.fonts.ready);
    await saveShot(await page.screenshot({ fullPage: true }), path.join(dir, `${name}.webp`));
    found[name] = await axeViolations(page);
  };

  await page.goto("/sign-in");
  await expect(page.getByRole("button", { name: "Continue" })).toBeVisible();
  await shot("1-sign-in-email");
  await page.getByLabel("Email").fill("someone@example.com");
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByLabel("Password", { exact: true })).toBeFocused();
  await shot("2-sign-in-password");
  if (project === "tablet") {
    // The narrower side panel, the alternative to the band.
    await page.evaluate(() => document.querySelector("[data-auth-tablet]")?.setAttribute("data-auth-tablet", "panel"));
    await shot("3-sign-in-tablet-panel");
  }
  await page.goto("/sign-up");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await shot("4-sign-up");
  await page.goto("/platform-admin/login");
  await expect(page.getByRole("heading", { level: 1, name: "Staff sign-in" })).toBeVisible();
  await shot("5-staff-sign-in");

  fs.writeFileSync(path.join(dir, "axe.json"), `${JSON.stringify(found, null, 2)}\n`);
  const failures = Object.entries(found).filter(([, list]) => list.length).map(([name, list]) => `${name}: ${list.join("; ")}`);
  expect(failures, failures.join("\n")).toEqual([]);
});
