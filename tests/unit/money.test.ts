import { describe, expect, it } from "vitest";
import { currencyExponent, formatMoney, formatPercent, fromBasisPoints, fromMinorUnits, toBasisPoints, toMinorUnits } from "@/utils/money";

// Prices are whole minor units; typed text is turned into them exactly.

describe("money", () => {
  it("knows each currency's minor digits", () => {
    expect(currencyExponent("NGN")).toBe(2);
    expect(currencyExponent("JPY")).toBe(0);
  });

  it("reads typed prices without floating-point error", () => {
    expect(toMinorUnits("15000000", "NGN")).toBe(1_500_000_000);
    expect(toMinorUnits("18,000,000", "NGN")).toBe(1_800_000_000);
    expect(toMinorUnits("0.29", "NGN")).toBe(29);
    expect(toMinorUnits("16500000.5", "NGN")).toBe(1_650_000_050);
    expect(toMinorUnits("1500", "JPY")).toBe(1500);
  });

  it("refuses text that isn't an amount in the currency", () => {
    for (const text of ["", "fifteen", "-5", "1.234", "1e6", "₦100", "1.5"]) {
      const currency = text === "1.5" ? "JPY" : "NGN";
      expect(toMinorUnits(text, currency), text).toBeNull();
    }
  });

  it("writes minor units back as a field value", () => {
    expect(fromMinorUnits(1_500_000_000, "NGN")).toBe("15000000");
    expect(fromMinorUnits(1_650_000_050, "NGN")).toBe("16500000.5");
    expect(fromMinorUnits(7, "NGN")).toBe("0.07");
    expect(fromMinorUnits(1500, "JPY")).toBe("1500");
  });

  it("formats prices, with minor digits only when there are some", () => {
    expect(formatMoney(1_500_000_000, "NGN", "en-NG")).toBe("₦15,000,000");
    expect(formatMoney(1_650_000_050, "NGN", "en-NG")).toBe("₦16,500,000.50");
  });

  it("reads percentages as whole basis points", () => {
    expect(toBasisPoints("30")).toBe(3000);
    expect(toBasisPoints("12.5")).toBe(1250);
    expect(toBasisPoints("0.25%")).toBe(25);
    expect(toBasisPoints("100")).toBe(10_000);
    for (const text of ["", "101", "12.345", "-5", "ten"]) expect(toBasisPoints(text), text).toBeNull();
    expect(fromBasisPoints(1250)).toBe("12.5");
    expect(formatPercent(3000, "en-NG")).toBe("30%");
    expect(formatPercent(1250, "en-NG")).toBe("12.5%");
  });
});
