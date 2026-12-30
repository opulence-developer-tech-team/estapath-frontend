import { describe, expect, it } from "vitest";
import { QUIET_MS, quietMs } from "@/lib/quietNetwork";

// Doc 18 §B: how long the connection must be quiet before the next screen is
// fetched ahead.
describe("the wait before fetching ahead", () => {
  it("is a second on slow 3G, where a round trip is 0.4 s, and never longer", () => {
    expect(quietMs(400)).toBe(1_000);
    expect(quietMs(2_300)).toBe(QUIET_MS);
  });

  it("is short on a good line, but never nothing", () => {
    expect(quietMs(165)).toBe(413);
    expect(quietMs(20)).toBe(100);
  });

  it("is the longest when the browser can't say how long an answer took", () => {
    expect(quietMs()).toBe(QUIET_MS);
    expect(quietMs(0)).toBe(QUIET_MS);
    expect(quietMs(NaN)).toBe(QUIET_MS);
  });
});
