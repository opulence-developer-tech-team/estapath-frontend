import { describe, expect, it } from "vitest";
import { dateInZone, fromZonedInput, phoneDigits, toZonedInput } from "@/utils/format";
import { formatPhone } from "@/utils/phone";

// Next-action times are typed in the organisation's time zone, whatever the
// browser's own zone is, and stored as UTC.
describe("zoned date-time inputs", () => {
  it("reads a Lagos wall-clock time as UTC+1", () => {
    expect(fromZonedInput("2026-12-05T15:00", "Africa/Lagos")).toBe("2026-12-05T14:00:00.000Z");
    expect(toZonedInput("2026-12-05T14:00:00.000Z", "Africa/Lagos")).toBe("2026-12-05T15:00");
  });

  it("follows daylight saving (London summer and winter)", () => {
    expect(fromZonedInput("2026-07-01T09:30", "Europe/London")).toBe("2026-07-01T08:30:00.000Z");
    expect(fromZonedInput("2026-01-15T09:30", "Europe/London")).toBe("2026-01-15T09:30:00.000Z");
  });

  it("round-trips across zones and midnight", () => {
    for (const zone of ["Africa/Lagos", "America/New_York", "Asia/Kolkata", "UTC"]) {
      const iso = fromZonedInput("2026-03-01T00:15", zone)!;
      expect(toZonedInput(iso, zone)).toBe("2026-03-01T00:15");
    }
  });

  it("rejects anything that isn't a datetime-local value", () => {
    expect(fromZonedInput("", "UTC")).toBeNull();
    expect(fromZonedInput("5 Dec 2026", "UTC")).toBeNull();
  });
});

describe("phone display", () => {
  it("formats E.164 for people and digits for links", () => {
    expect(formatPhone("+2348031234567")).toBe("+234 803 123 4567");
    expect(phoneDigits("+2348031234567")).toBe("2348031234567");
    expect(formatPhone(undefined)).toBe("");
  });
});

// A payment's date is midnight in the organisation's zone: in Lagos that is
// 23:00 UTC the day before, and it must still read as its own day (A1).
describe("dateInZone", () => {
  it("reads a Lagos midnight as that day, not the UTC day before", () => {
    expect(dateInZone("2026-12-13T23:00:00.000Z", "Africa/Lagos")).toBe("2026-12-14");
    expect(dateInZone("2026-12-14T23:30:00.000Z", "UTC")).toBe("2026-12-14");
  });
});
