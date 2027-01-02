import { describe, expect, it } from "vitest";
import { TIME_ZONE_OPTIONS } from "@/utils/timeZones";

// The widest field for a zone, on a 390 px phone, holds about 30 letters.
describe("the time zones to choose from", () => {
  it("a name in three parts loses its continent, so a phone never cuts it; what is sent stays whole", () => {
    expect(TIME_ZONE_OPTIONS).toContainEqual({ value: "America/Argentina/Rio_Gallegos", label: "Argentina/Rio_Gallegos" });
    expect(TIME_ZONE_OPTIONS).toContainEqual({ value: "Africa/Johannesburg", label: "Africa/Johannesburg" });
    expect(new Set(TIME_ZONE_OPTIONS.map(({ label }) => label)).size).toBe(TIME_ZONE_OPTIONS.length);
  });
});
