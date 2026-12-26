import { BuyerLocationType, BuyerSource, BuyerStage, CallDirection, CallOutcome, LostReason, PreferredChannel, UnitType } from "@/utils/enum";

// The pipeline, in order (spec §3); Lost is shown last.
export const STAGE_ORDER: BuyerStage[] = [
  BuyerStage.Enquiry,
  BuyerStage.Contacted,
  BuyerStage.Qualified,
  BuyerStage.InspectionScheduled,
  BuyerStage.InspectionCompleted,
  BuyerStage.Negotiation,
  BuyerStage.Purchased,
  BuyerStage.PayingInstalments,
  BuyerStage.FullyPaid,
  BuyerStage.Lost,
];

// Stages a person sets by hand (Q32). Purchased comes from creating a sale,
// Paying instalments and Fully paid from the payments (Phase 4).
export const MANUAL_STAGES: BuyerStage[] = [
  BuyerStage.Enquiry,
  BuyerStage.Contacted,
  BuyerStage.Qualified,
  BuyerStage.InspectionScheduled,
  BuyerStage.InspectionCompleted,
  BuyerStage.Negotiation,
];

export const SALE_STAGES: BuyerStage[] = [BuyerStage.Purchased, BuyerStage.PayingInstalments, BuyerStage.FullyPaid];

export const STAGE_LABELS: Record<BuyerStage, string> = {
  [BuyerStage.Enquiry]: "Enquiry",
  [BuyerStage.Contacted]: "Contacted",
  [BuyerStage.Qualified]: "Qualified",
  [BuyerStage.InspectionScheduled]: "Inspection scheduled",
  [BuyerStage.InspectionCompleted]: "Inspection completed",
  [BuyerStage.Negotiation]: "Negotiation",
  [BuyerStage.Purchased]: "Purchased",
  [BuyerStage.PayingInstalments]: "Paying instalments",
  [BuyerStage.FullyPaid]: "Fully paid",
  [BuyerStage.Lost]: "Lost",
};

export const SOURCE_LABELS: Record<BuyerSource, string> = {
  [BuyerSource.WhatsApp]: "WhatsApp",
  [BuyerSource.Facebook]: "Facebook",
  [BuyerSource.Instagram]: "Instagram",
  [BuyerSource.TikTok]: "TikTok",
  [BuyerSource.X]: "X (Twitter)",
  [BuyerSource.Snapchat]: "Snapchat",
  [BuyerSource.PhoneCall]: "Phone call",
  [BuyerSource.Sms]: "SMS",
  [BuyerSource.Referral]: "Referral",
  [BuyerSource.Realtor]: "Realtor",
  [BuyerSource.WalkIn]: "Walk-in or site visit",
  [BuyerSource.Import]: "Import",
  [BuyerSource.Other]: "Other",
};

// Import is set only by an import (Phase 5b).
export const MANUAL_SOURCES = Object.values(BuyerSource).filter((source) => source !== BuyerSource.Import);

export const LOST_REASON_LABELS: Record<LostReason, string> = {
  [LostReason.Price]: "Price",
  [LostReason.Location]: "Location",
  [LostReason.WentElsewhere]: "Bought elsewhere",
  [LostReason.NoResponse]: "Stopped responding",
  [LostReason.NotReady]: "Not ready to buy",
  [LostReason.FraudFear]: "Worried about fraud or title",
  [LostReason.Other]: "Other",
};

export const CHANNEL_LABELS: Record<PreferredChannel, string> = {
  [PreferredChannel.WhatsApp]: "WhatsApp",
  [PreferredChannel.Sms]: "SMS",
  [PreferredChannel.Call]: "Phone call",
  [PreferredChannel.Messenger]: "Messenger",
  [PreferredChannel.Instagram]: "Instagram",
};

export const LOCATION_LABELS: Record<BuyerLocationType, string> = {
  [BuyerLocationType.InCountry]: "In the country",
  [BuyerLocationType.Abroad]: "Abroad",
};

export const INTEREST_TYPE_LABELS: Record<UnitType, string> = {
  [UnitType.Plot]: "Plot",
  [UnitType.House]: "House",
  [UnitType.Apartment]: "Apartment",
  [UnitType.Other]: "Other",
};

export const buyersContent = {
  title: "Buyers",
  ownerDescription: "Everyone your team is selling to, from the first enquiry onwards.",
  repDescription: "The buyers assigned to you, from the first enquiry onwards.",
  add: "Add buyer",
  loading: "Loading buyers…",
  empty: "No buyers yet. Add the first one to start their timeline.",
  emptyRep: "No buyers are assigned to you yet. Add one, or ask an Owner/Admin to assign some.",
  emptyFiltered: "No buyers at this stage.",
  emptySearch: (search: string) => `No buyer matches “${search}”.`,
  search: "Search by name or phone number",
  filterLabel: "Show buyers",
  all: "All",
  listLabel: "Buyers",
  columns: { name: "Buyer", stage: "Stage", next: "Next action", assigned: "Assigned to" },
  more: "Show more",
  exportCsv: "Export CSV",
  exportFiltered: "Export these",
  since: (date: string) => `First enquiry since ${date}`,
  // Phase 6: opened from a line on the Owner's Today.
  whoNoRep: "Buyers with no rep",
  whoImported: "Imported buyers with no rep",
  whoRep: "One person's buyers",
  clearWho: "Show everyone's buyers",
  clearSince: "Show buyers from any date",
  unassigned: "Unassigned",
  assignedTo: (name: string) => `Assigned to ${name}`,
  noNextAction: "No next action",
  overdue: "Overdue",
  back: "Buyers",

  // Add and edit
  newTitle: "Add a buyer",
  newDescription: "A phone number can belong to one buyer only; if it's already used, you'll see who has it.",
  editTitle: "Edit buyer",
  name: "Full name",
  phone: "Phone number",
  phoneHint: "As the buyer gives it, for example 0803 123 4567, or with the country code for a number abroad.",
  source: "Where did they come from?",
  chooseSource: "Choose…",
  locationType: "Where do they live?",
  country: "Country",
  countryHint: "Two letters, for example GB or US.",
  city: "City or area",
  budgetMin: "Lowest budget",
  budgetMax: "Highest budget",
  budgetHint: "Optional.",
  badAmount: "Please enter an amount, for example 15,000,000.",
  interestTypes: "Interested in",
  interestEstates: "Estates they asked about",
  interestNotes: "What they're looking for",
  preferredChannel: "Prefers to be contacted by",
  stage: "Stage",
  nextAction: "Next action",
  nextActionAt: "When",
  assignTo: "Assign to",
  assignFromCampaign: (name: string) => `${name} runs this campaign, so they're chosen; you can change it.`,
  me: "Me",
  nobody: "Nobody yet",
  notes: "Notes",
  notesHint: "Staff only; never sent to the buyer.",
  enquiredAt: "First enquiry",
  create: "Add buyer",
  duplicateTitle: "This phone number already belongs to a buyer.",
  duplicateOpen: (name: string) => `Open ${name}`,
  savedAlready: "Found: this buyer was saved.",
  duplicateOther: (assignedTo?: string) =>
    assignedTo ? `They're assigned to ${assignedTo}. Ask an Owner/Admin if they should be yours.` : "Ask an Owner/Admin about this buyer.",
  similarTitle: "A buyer with the same name already exists.",
  similarText: "Check it isn't the same person before adding another.",
  similarOpen: "Open",
  addAnyway: "Add anyway",

  // The buyer's page
  loadingBuyer: "Loading buyer…",
  call: "Call",
  whatsapp: "WhatsApp",
  edit: "Edit",
  remove: "Remove buyer",
  confirmRemove: (name: string) => `Remove ${name}? They'll be hidden from every list.`,
  stageTitle: "Stage",
  moveTo: "Move to",
  move: "Move",
  // UI-M snackbar after a stage move; Undo moves the buyer back (a new move, recorded like any other).
  movedTo: (stage: string) => `Moved to ${stage}.`,
  movedBack: (stage: string) => `Moved back to ${stage}.`,
  undo: "Undo",
  lostReason: "Why was the buyer lost?",
  chooseReason: "Choose a reason…",
  lostNote: "Note (optional)",
  saleStageLocked: "It follows their sales and payments: see Sales below.",
  nextActionTitle: "Next action",
  saveNextAction: "Save",
  clearNextAction: "Clear",
  assignmentTitle: "Assigned to",
  assign: "Assign",
  assignedToYou: "Assigned to you.",
  switchesTitle: "Automation",
  salesAutomation: "AI sales follow-ups",
  salesAutomationHint: "Off by default. When on, approved AI follow-ups may go to this buyer (from Stage 3). Turns off when a rep takes over.",
  paymentReminders: "Payment reminders",
  paymentRemindersHint: "Instalment reminders. Available after the buyer's first sale.",
  on: "On",
  off: "Off",
  detailsTitle: "Details",
  lives: "Lives",
  budget: "Budget",
  from: "Source",
  interests: "Interested in",
  prefers: "Prefers",
  enquired: "First enquiry",
  timelineTitle: "Timeline",
  timelineEmpty: "Nothing on the timeline yet.",
  timelineMore: "Show older",
  lastContact: "Last contact",
  campaign: "Campaign (optional)",
  noCampaign: "None",
  campaignLabel: "Campaign",
  pastedMessage: "Their first message (optional)",
  pastedMessageHint: "Paste it here. A reference code like [ref TK-07] fills in the campaign.",
  foundCode: (code: string, name: string) => `Found ${code}: ${name}.`,
  noCodeFound: "No campaign code found in this message.",
  campaignCardTitle: "Campaign",
  noCampaignYet: "Not linked to a campaign.",
  pasteToFind: "Paste a message from the buyer",
  pasteToFindHint: "If it has a reference code like [ref TK-07], you can link the campaign.",
  findCode: "Find the code",
  linkCampaign: (name: string) => `Link to ${name}`,
  alsoTouched: "They also came through another campaign; the first one stays their campaign.",
  addToTimeline: "Add to the timeline",
  addNote: "Note",
  logCall: "Call",
  noteLabel: "Note",
  noteHint: "Staff only; never sent to the buyer.",
  noteEmpty: "Please write the note first.",
  notMoved: (stage: string, reason: string) => `Not moved: the buyer is still at ${stage}. ${reason}`,
  switchNotChanged: (reason: string) => `Not changed: the switch is back as it was. ${reason}`,
  lostNeedsReason: "Please choose why the buyer was lost.",
  saveNote: "Add note",
  // Part B: a note shows at once and is saved behind it.
  noteSaving: "Saving…",
  noteNotSaved: (reason: string) => `Your note wasn't saved, so it's back here to try again. ${reason}`,
  callDirection: "Who called?",
  callWhen: "When",
  callOutcome: "How did it go?",
  callMinutes: "Length in minutes (optional)",
  callMinutesError: "Please enter the length in whole minutes.",
  callNotes: "What was said (optional)",
  saveCall: "Log call",
  cancel: "Cancel",
  hideNote: "Hide",
  confirmHideNote: "Hide this note? It stays in the records but no longer shows on the timeline.",
  noteBadge: "Note",
  callBadge: "Call",
};

export const CALL_DIRECTION_LABELS: Record<CallDirection, string> = {
  [CallDirection.Outbound]: "I called them",
  [CallDirection.Inbound]: "They called",
};

export const CALL_OUTCOME_LABELS: Record<CallOutcome, string> = {
  [CallOutcome.Answered]: "Answered",
  [CallOutcome.NoAnswer]: "No answer",
  [CallOutcome.Busy]: "Busy",
  [CallOutcome.Voicemail]: "Voicemail",
  [CallOutcome.Failed]: "Didn't connect",
};

// A buyer's budget on one line.
export const budgetLine = (min: string | undefined, max: string | undefined) =>
  min && max ? `${min} to ${max}` : min ? `From ${min}` : max ? `Up to ${max}` : "";

// One line per timeline entry (system events; notes and calls show their own text).
export const SWITCH_LABELS: Record<string, string> = {
  salesAutomation: "AI sales follow-ups",
  paymentReminders: "Payment reminders",
};

export const timelineContent = {
  system: "Estapath",
  saleCreated: (unit: string, price: string) => (unit ? `Sale recorded: unit ${unit} for ${price}` : `Sale recorded for ${price}`),
  saleTerms: (plan: string, count: number) => `${plan}, ${count} ${count === 1 ? "payment" : "payments"} in the schedule`,
  unappliedUsed: (amount: string) => `${amount} unapplied money applied`,
  salePlanChanged: (from: string, to: string) => `Plan changed: price ${from} → ${to}`,
  salePlanTerms: (from: string, to: string) => `Terms: ${from} → ${to}`,
  saleReallocated: (amount: string, from: string, to: string) => `${amount} moved from ${from} to ${to}`,
  saleCancelled: "Sale cancelled",
  paidOnSale: (amount: string) => `${amount} had been paid on it`,
  reason: (text: string) => `Reason: ${text}`,
  buyerCreated: (stage: string) => `Buyer added at ${stage}`,
  stageChanged: (from: string, to: string) => `Moved from ${from} to ${to}`,
  lostBecause: (reason: string) => `Reason: ${reason}`,
  assignedTo: (name: string) => `Assigned to ${name}`,
  unassigned: "No longer assigned to anyone",
  was: (name: string) => `Before: ${name}`,
  switchChanged: (name: string, on: boolean) => `${name} turned ${on ? "on" : "off"}`,
  noteHidden: "A note was hidden",
  inspectionBooked: (kind: string, estate: string) => `${kind} booked at ${estate}`,
  inspectionRebooked: (kind: string, estate: string) => `${kind} changed: ${estate}`,
  inspectionFor: (when: string) => `For ${when}`,
  inspectionStatus: (status: string) => `Inspection: ${status}`,
  byInspection: "After an inspection",
  campaignFound: (name: string, code: string) => `Came from the campaign ${name} (${code})`,
  foundInMessage: "Code found in their message",
  chosenByHand: "Chosen by hand",
  someone: "a team member",
  callLine: (direction: string, outcome: string, minutes?: number) => [direction, outcome, minutes ? `${minutes} min` : undefined].filter(Boolean).join(" · "),
};
