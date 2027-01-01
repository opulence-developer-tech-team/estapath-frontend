import { expect, Page, test } from "@playwright/test";
import { E2E } from "../playwright.config";
import { sharedContent } from "@/resources/shared";

// Doc 19 §E: the tagline, and what a shared link shows.
const meta = (page: Page, name: string) => page.locator(`meta[property="${name}"], meta[name="${name}"]`).first().getAttribute("content");

for (const { path, title, linkTitle } of [
  { path: "/sign-in", title: "Sign in | Estapath", linkTitle: "Sign in to Estapath" },
  { path: "/sign-up", title: "Create account | Estapath", linkTitle: "Create your Estapath account" },
]) {
  test(`${path} says the tagline, and its link shows a title, the tagline and a picture`, async ({ page, request }) => {
    await page.goto(path);
    await expect(page.getByText(sharedContent.tagline).filter({ visible: true })).toHaveCount(1);
    await expect(page).toHaveTitle(title);
    expect(await meta(page, "description")).toBe(sharedContent.tagline);
    expect(await meta(page, "og:title")).toBe(linkTitle);
    expect(await meta(page, "og:description")).toBe(sharedContent.tagline);
    expect(await meta(page, "og:url")).toBe(`${E2E.appUrl}${path}`);
    // Full addresses: WhatsApp doesn't follow a short one.
    const picture = (await meta(page, "og:image"))!;
    expect(picture).toBe(`${E2E.appUrl}/assets/brand/estapath-link.png`);
    const answer = await request.get(picture);
    expect(answer.status()).toBe(200);
    expect(answer.headers()["content-type"]).toBe("image/png");
    // Search engines still stay out.
    expect(await meta(page, "robots")).toContain("noindex");
  });
}

test("a signed-in page shared by accident shows the sign-in link's preview, and no name", async ({ request }) => {
  const html = await (await request.get("/buyers/65f000000000000000000001")).text();
  expect(html).toContain("Sign in to Estapath");
  expect(html.match(/<meta property="og:[^>]+>/g)!.join(" ")).not.toContain("65f000000000000000000001");
});

test("on a desktop the tagline is on the green side", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/sign-in");
  await expect(page.locator("aside").getByText(sharedContent.tagline)).toBeVisible();
  await expect(page.getByText(sharedContent.tagline).filter({ visible: true })).toHaveCount(1);
});

test("the staff console's sign-in keeps its own words", async ({ page }) => {
  await page.goto("/platform-admin/login");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.getByText(sharedContent.tagline).filter({ visible: true })).toHaveCount(0);
});
