import { AiLimitLevel, AiModel, AiReadinessItem, AiRunOutcome, AiTask, BadgeTone, EstateAiState } from "@/utils/enum";

// Estapath AI (spec §15 item 1): always named, always violet with the
// sparkle and the word "AI", never colour alone.
export const aiContent = {
  name: "Estapath AI",
  tab: "Estapath AI",
  loading: "Loading Estapath AI…",
  intro: "Estapath AI only uses this estate's approved property information, and only suggests: a person accepts, edits or rejects everything it drafts.",
  switchLabel: "Estapath AI for this estate",
  on: "On",
  off: "Off",
  switchedOnHint: "On: Estapath AI can work on this estate.",
  switchOffHint: "Off: nothing about this estate goes to the AI.",
  disabledHint: "Add the missing information below and approve it to switch the AI on.",
  inactiveNotice: (estate: string) => `Estapath AI is on but not active for ${estate}: something it needs is missing. A person handles this estate's buyers until the information is complete and approved.`,
  archivedNotice: "This estate is archived, so Estapath AI doesn't work on it.",
  repNotice: "Only an Owner or Admin can switch Estapath AI on or off.",
  checklist: "What Estapath AI needs",
  checklistHint: "From the approved property information. Drafts don't count until they are approved.",
  done: "Done",
  missing: "Missing",
  fix: (label: string) => `Add ${label.toLowerCase()}`,
  // Suggest buyer questions
  suggestTitle: "Suggest buyer questions",
  suggestIntro: "Estapath AI reads the approved information and what buyers have asked, and suggests questions you haven't answered yet. Accepted questions go into a draft for you to answer.",
  suggest: "Suggest buyer questions",
  suggestOff: "Switch the AI on to get suggestions.",
  pendingTitle: "Suggestions to decide",
  noPending: "No suggestions waiting. Ask Estapath AI for some.",
  suggestedBy: "Suggested by Estapath AI",
  why: "Why",
  accept: "Accept",
  edit: "Edit",
  reject: "Reject",
  saveAndAccept: "Save and accept",
  cancel: "Cancel",
  editLabel: "Question",
  accepted: "Added to the draft. Answer it in the property information, then approve the draft.",
  rejected: "Suggestion rejected.",
  // Part B: a decision shows at once; refused, the suggestion comes back.
  notDecided: (reason: string) => `That didn't go through, so the suggestion is back in the list. ${reason}`,
  openDraft: "Answer in property information",
  // Warnings before a change (spec §15 item 13)
  confirmArchive: (estate: string) => `Archive ${estate}? Estapath AI stops working on it, and its buyers are handled by a person.`,
  confirmPlan: (plan: string, missing: string[]) =>
    `Estapath AI would stop working on this estate: "${plan}" is listed in its approved information, so it would be missing ${missing.join("; ")}. Continue?`,
};

// The estate's AI in a badge (spec §15 item 13): "AI ready" or "AI not
// active: N items missing". Violet with the sparkle only while it works.
export const aiBadge = (ai: { enabled: boolean; state: EstateAiState; ready: boolean; missingCount: number }): { label: string; tone: BadgeTone } => {
  if (!ai.ready || ai.state === EstateAiState.Inactive) {
    const count = Math.max(ai.missingCount, 1);
    return { label: `AI not active: ${count} ${count === 1 ? "item" : "items"} missing`, tone: ai.enabled ? BadgeTone.Overdue : BadgeTone.Neutral };
  }
  return ai.enabled ? { label: "AI ready", tone: BadgeTone.Ai } : { label: "AI ready · off", tone: BadgeTone.Neutral };
};

// The editor section each missing item opens at.
export const READINESS_SECTIONS: Record<AiReadinessItem, string> = {
  [AiReadinessItem.PricesAndPlans]: "prices",
  [AiReadinessItem.LocationAndDirections]: "locationDescription",
  [AiReadinessItem.TitleDocuments]: "titleDocuments",
  [AiReadinessItem.IncludedAndFees]: "included",
  [AiReadinessItem.InspectionTimes]: "inspection",
  [AiReadinessItem.BuyerQuestions]: "requiredQuestions",
};

export const READINESS_LABELS: Record<AiReadinessItem, string> = {
  [AiReadinessItem.PricesAndPlans]: "Price and payment plans",
  [AiReadinessItem.LocationAndDirections]: "Location and directions",
  [AiReadinessItem.TitleDocuments]: "Title and documents",
  [AiReadinessItem.IncludedAndFees]: "What's included and extra fees",
  [AiReadinessItem.InspectionTimes]: "Inspection times",
  [AiReadinessItem.BuyerQuestions]: "Answers to common buyer questions",
};

export const AI_TASK_LABELS: Record<AiTask, string> = {
  [AiTask.SuggestBuyerQuestions]: "Suggest buyer questions",
  [AiTask.ImportMapColumns]: "Import: propose the columns",
  [AiTask.ImportReadRows]: "Import: read unclear cells",
  [AiTask.ImportReadPhoto]: "Import: read ledger photos",
  [AiTask.ReceiptReadImage]: "Read a receipt photo",
  [AiTask.ReceiptReadText]: "Read a pasted bank alert",
  [AiTask.ChatRead]: "Read an imported chat",
  [AiTask.InspectionOutcome]: "Fill in an inspection's outcome",
  [AiTask.DraftMessage]: "Word a message to a buyer",
};

export const AI_MODEL_LABELS: Record<AiModel, string> = {
  [AiModel.Haiku55]: "Claude Haiku 5.5",
  [AiModel.Sonnet55]: "Claude Sonnet 5.5",
  [AiModel.Opus55]: "Claude Opus 5.5",
};

export const AI_OUTCOME_LABELS: Record<AiRunOutcome, string> = {
  [AiRunOutcome.Ok]: "Done",
  [AiRunOutcome.ValidationFailed]: "Answer refused",
  [AiRunOutcome.Refused]: "Declined",
  [AiRunOutcome.Error]: "AI unavailable",
  [AiRunOutcome.Blocked]: "Not run",
};

export const aiUsageContent = {
  title: "AI usage",
  intro: "What Estapath AI has cost your company this month, against your plan's allowance. When the allowance is used up, only the AI pauses; everything else keeps working.",
  loading: "Loading AI usage…",
  plan: (plan: string) => `${plan.charAt(0).toUpperCase()}${plan.slice(1)} plan`,
  month: (month: string) => new Intl.DateTimeFormat("en-GB", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${month}-01T00:00:00Z`)),
  spent: (spent: string, allowance: string) => `${spent} of ${allowance}`,
  meterLabel: "Share of this month's allowance used",
  levels: {
    [AiLimitLevel.Ok]: "Within your allowance.",
    [AiLimitLevel.Warning]: (percent: number) => `${percent}% of this month's allowance used. At 100% Estapath AI pauses until next month; everything else keeps working.`,
    [AiLimitLevel.Reached]: "This month's allowance is used up. Estapath AI is paused until next month; everything else in Estapath works as usual.",
  },
  models: "Model per task",
  totals: "This month by task",
  runs: "Latest runs",
  noRuns: "No AI runs this month.",
  runsCount: (count: number) => `${count} ${count === 1 ? "run" : "runs"}`,
  tokens: (input: number, output: number) => `${input.toLocaleString("en")} in · ${output.toLocaleString("en")} out`,
  by: (name: string) => `by ${name}`,
  formerMember: "a former member",
};

// Micro-dollars as US dollars: cents for allowances, finer for single runs.
export const formatUsd = (microUsd: number, fine = false) =>
  `USD ${(microUsd / 1_000_000).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: fine ? 4 : 2 })}`;
