import { describe, expect, it } from "vitest";
import { importPollDelay } from "@/constants/import";

// A2: after failed checks the import page waits longer each time, up to 15 s.
describe("importPollDelay", () => {
  it("backs off 1.5 s, 3 s, 6 s, 12 s, then stays at 15 s", () => {
    expect([1, 2, 3, 4, 5, 9].map(importPollDelay)).toEqual([1500, 3000, 6000, 12000, 15000, 15000]);
  });
});
