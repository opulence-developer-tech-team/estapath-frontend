import { SetupStep } from "@/utils/enum";

// The checklist on Home (doc 19 §B).
export const checklistContent = {
  title: "Setting up",
  done: (count: number, total: number) => `${count} of ${total} done`,
  line: (count: number, total: number) => `Setting up: ${count} of ${total}`,
  lineNext: (step: string) => `Next: ${step}`,
  next: "Next",
  requiredDone: "Company, estate, plots, a plan",
  stepDone: "Done",
  skip: "Skip for now",
  skipLabel: (step: string) => `Skip for now: ${step}`,
  skipped: "Skipped",
  askAgain: "Ask me again",
  askAgainLabel: (step: string) => `Ask me again: ${step}`,
  after: { [SetupStep.SalesAi]: "After the information", [SetupStep.Campaign]: "After the sales AI" } as Partial<Record<SetupStep, string>>,
  showAll: "Show all",
  showFewer: "Show fewer",
  fold: "Fold up",
  hide: "Hide",
  hidden: "Hidden. It's in the menu as \"Setup checklist\".",
  keepOnHome: "Keep it on Home",
  kept: "The checklist is on Home again.",
  allSet: "You're all set",
  allSetDescription: "Everything here is done or skipped. This list won't come back after you close it.",
  close: "Close",
  finished: "Setting up is finished. There is nothing left on the checklist.",
};

// `title` heads the "Next" card; `label` is the step in a list; `action` is
// its button (the first payment's follows the records).
export const CHECKLIST_WORDS: Record<SetupStep, { label: string; title: string; reason: string; action: string }> = {
  [SetupStep.Company]: { label: "Your company", title: "Your company", reason: "", action: "" },
  [SetupStep.Estate]: { label: "Your first estate", title: "Add your first estate", reason: "Plots, prices and buyers all belong to an estate.", action: "Add the estate" },
  [SetupStep.Units]: { label: "Plots or houses", title: "Add its plots or houses", reason: "A sale needs a plot with a price.", action: "Add plots" },
  [SetupStep.Plan]: { label: "One way to pay", title: "Add one way to pay", reason: "A sale uses it to work out what is due, and when.", action: "Add a payment plan" },
  [SetupStep.FirstPayment]: { label: "First payment", title: "Record your first payment", reason: "Collections and receipts start from it.", action: "" },
  [SetupStep.Team]: { label: "Invite your sales reps", title: "Invite your sales reps", reason: "Each rep gets their own sign-in and their own list.", action: "Invite a rep" },
  [SetupStep.PropertyInfo]: { label: "Property information for the AI", title: "Add property information for the AI", reason: "The AI can't answer about this estate until it's done.", action: "Add the information" },
  [SetupStep.SalesAi]: { label: "Turn on the sales AI", title: "Turn on the sales AI", reason: "It drafts the follow-ups; your reps send them.", action: "Open the sales AI" },
  [SetupStep.Campaign]: { label: "First campaign", title: "Add your first campaign", reason: "See which advert brings buyers who pay.", action: "Add a campaign" },
  [SetupStep.ReceiptDetails]: { label: "Receipt details", title: "Add your receipt details", reason: "Your address, number and logo, on every receipt.", action: "Add the details" },
  [SetupStep.Password]: { label: "Set a password", title: "Set a password", reason: "So you can get in without Google.", action: "Set a password" },
  [SetupStep.Import]: { label: "Import buyers and payments", title: "Import buyers and payments", reason: "Bring your sheet in, instead of typing it.", action: "Import a sheet" },
};
