import { describe, expect, it } from "vitest";
import { aiBadge, formatUsd } from "@/resources/ai";
import { BadgeTone, EstateAiState } from "@/utils/enum";

describe("aiBadge", () => {
  it("is violet only while the AI is on and ready", () => {
    expect(aiBadge({ enabled: true, state: EstateAiState.Active, ready: true, missingCount: 0 })).toEqual({ label: "AI ready", tone: BadgeTone.Ai });
    expect(aiBadge({ enabled: false, state: EstateAiState.Off, ready: true, missingCount: 0 })).toEqual({ label: "AI ready · off", tone: BadgeTone.Neutral });
  });

  it("counts missing items, singular and plural", () => {
    expect(aiBadge({ enabled: false, state: EstateAiState.Off, ready: false, missingCount: 1 }).label).toBe("AI not active: 1 item missing");
    expect(aiBadge({ enabled: false, state: EstateAiState.Off, ready: false, missingCount: 4 }).label).toBe("AI not active: 4 items missing");
  });

  it("flags an estate whose switched-on AI went inactive", () => {
    expect(aiBadge({ enabled: true, state: EstateAiState.Inactive, ready: false, missingCount: 2 })).toEqual({ label: "AI not active: 2 items missing", tone: BadgeTone.Overdue });
  });
});

describe("formatUsd", () => {
  it("shows cents for allowances and finer amounts for single runs", () => {
    expect(formatUsd(25_000_000)).toBe("USD 25.00");
    expect(formatUsd(1_234)).toBe("USD 0.00");
    expect(formatUsd(1_234, true)).toBe("USD 0.0012");
  });
});
