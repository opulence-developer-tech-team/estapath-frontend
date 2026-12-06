import { describe, expect, it } from "vitest";
import { cn } from "@/lib/utils";

// P2-FIX: a text size passed to a component must not remove its text colour
// (the units list's Remove button lost its red this way).
describe("cn", () => {
  it("keeps a text colour when a text size is added", () => {
    expect(cn("text-cb42318 text-c16", "text-c14")).toBe("text-cb42318 text-c14");
  });

  it("still lets a later size or colour replace an earlier one", () => {
    expect(cn("text-c16 text-c13201b", "text-c12 text-c55625c")).toBe("text-c12 text-c55625c");
  });

  it("knows the UI-M type roles as sizes, not colours", () => {
    expect(cn("text-c1a5c48 text-body-l", "text-label-m")).toBe("text-c1a5c48 text-label-m");
    expect(cn("text-cffffff text-title-m")).toBe("text-cffffff text-title-m");
  });
});
