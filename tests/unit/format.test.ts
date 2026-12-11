import { describe, expect, it } from "vitest";
import { placeLine } from "@/utils/format";

describe("placeLine", () => {
  it("joins area, city and region", () => {
    expect(placeLine({ area: "Eleko", city: "Ibeju-Lekki", region: "Lagos" })).toBe("Eleko, Ibeju-Lekki, Lagos");
  });

  it("doesn't repeat a part: Lekki, Lagos, Lagos is Lekki, Lagos", () => {
    expect(placeLine({ area: "Lekki", city: "Lagos", region: "Lagos" })).toBe("Lekki, Lagos");
    expect(placeLine({ area: "Abuja", city: "Abuja", region: "Federal Capital Territory" })).toBe("Abuja, Federal Capital Territory");
  });

  it("treats case, spaces and full stops alike when checking for a repeat", () => {
    expect(placeLine({ area: "Lekki", city: " lagos ", region: "LAGOS." })).toBe("Lekki, lagos");
  });

  it("leaves out empty parts", () => {
    expect(placeLine({ area: "", city: "Mowe", region: undefined })).toBe("Mowe");
    expect(placeLine({})).toBe("");
  });
});
