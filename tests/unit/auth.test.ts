import { describe, expect, it } from "vitest";
import { ROUTES } from "@/constants/auth";
import { safeRedirect } from "@/utils/auth";

const ORIGIN = "https://app.estapath.example";

describe("safeRedirect", () => {
  it("keeps a path on this site", () => {
    expect(safeRedirect("/settings/team", ORIGIN)).toBe("/settings/team");
    expect(safeRedirect("/settings/team?tab=reps#top", ORIGIN)).toBe("/settings/team?tab=reps#top");
  });

  it.each([
    ["backslash after the slash", "/\\evil.com"],
    ["protocol-relative URL", "//evil.com"],
    ["percent-encoded backslash", "/%5Cevil.com"],
    ["lower-case percent-encoded backslash", "/%5cevil.com"],
    ["absolute URL", "https://evil.com"],
    ["tab inside the slashes", "/\t/evil.com"],
    ["newline", "/\nevil.com"],
    ["DEL character", "/\u007fevil.com"],
    ["percent-encoded tab", "/%09/evil.com"],
    ["broken percent-encoding", "/%E0%A4%A"],
    ["javascript URL", "javascript:alert(1)"],
    ["relative path", "settings/team"],
    ["empty value", ""],
  ])("refuses a %s", (_, value) => {
    expect(safeRedirect(value, ORIGIN)).toBe(ROUTES.DASHBOARD);
  });

  it("falls back to the dashboard when there is no value", () => {
    expect(safeRedirect(null, ORIGIN)).toBe(ROUTES.DASHBOARD);
  });
});
