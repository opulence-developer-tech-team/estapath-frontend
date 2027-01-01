import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { LINK_PICTURE, linkPreview } from "@/lib/linkPreview";
import { sharedContent } from "@/resources/shared";

const root = path.resolve(__dirname, "../..");
const TAGLINE = "The AI sales and collections assistant for property developers.";

// Doc 19 §E.
describe("the tagline and a shared link", () => {
  it("is the same sentence everywhere, both READMEs included", () => {
    expect(sharedContent.tagline).toBe(TAGLINE);
    for (const file of ["README.md", "../estapath-backend/README.md", "../estapath-backend/PROJECT_SPEC.md"]) {
      expect(fs.readFileSync(path.join(root, file), "utf8").toLowerCase(), file).toContain(TAGLINE.toLowerCase());
    }
  });

  it("has a picture WhatsApp can show: under 600 KB, 1200 × 630", () => {
    const picture = fs.readFileSync(path.join(root, "public", LINK_PICTURE.url));
    expect(picture.length).toBeLessThan(600 * 1024);
    // A PNG's width and height are at bytes 16 and 20.
    expect([picture.readUInt32BE(16), picture.readUInt32BE(20)]).toEqual([LINK_PICTURE.width, LINK_PICTURE.height]);
  });

  it("names the page without the brand, and no address when it is the general one", () => {
    expect(linkPreview("Create your account", "/sign-up").openGraph).toMatchObject({ title: "Create your account", description: TAGLINE, url: "/sign-up", images: [{ url: LINK_PICTURE.url }] });
    expect(linkPreview("Estapath").openGraph).not.toHaveProperty("url");
  });
});
