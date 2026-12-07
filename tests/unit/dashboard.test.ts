import { describe, expect, it } from "vitest";
import { dashboardContent } from "@/resources/dashboard";
import { joinList } from "@/utils/format";

// The summary under the greeting reads as one list: "a, b, and c".

describe("joinList", () => {
  it("joins one, two and three parts as a list", () => {
    expect(joinList([])).toBe("");
    expect(joinList(["a"])).toBe("a");
    expect(joinList(["a", "b"])).toBe("a and b");
    expect(joinList(["a", "b", "c"])).toBe("a, b, and c");
  });
});

describe("dashboard summary", () => {
  const { summary } = dashboardContent;

  it("three parts: commas, then one 'and' before the last", () => {
    expect(summary(11, 1, true, 2)).toBe("11 follow-ups are overdue, 2 sales have overdue instalments, and 1 inspection is booked for today.");
  });

  it("two parts: one 'and', no comma", () => {
    expect(summary(11, 0, true, 2)).toBe("11 follow-ups are overdue and 2 sales have overdue instalments.");
    expect(summary(0, 3, true, 1)).toBe("1 sale has overdue instalments and 3 inspections are booked for today.");
  });

  it("one part, singular and plural", () => {
    expect(summary(1, 0, false)).toBe("1 follow-up is overdue.");
    expect(summary(2, 0, false)).toBe("2 follow-ups are overdue.");
    expect(summary(0, 1, false)).toBe("1 inspection is booked for today.");
    expect(summary(0, 0, true, 1)).toBe("1 sale has overdue instalments.");
  });

  it("nothing: the calm line for each role", () => {
    expect(summary(0, 0, true)).toBe("Nothing is overdue across your team, and no inspections today.");
    expect(summary(0, 0, false)).toBe("Nothing is overdue, and no inspections today.");
  });
});
