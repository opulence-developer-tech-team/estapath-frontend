import { AddResult, BadgeTone, EarlierVisit, InspectionDayStatus, InspectionStatus } from "@/utils/enum";

// Group inspection days (17 Part B).
const people = (count: number) => (count === 1 ? "1 person" : `${count} people`);
const buyers = (count: number) => (count === 1 ? "1 buyer" : `${count} buyers`);

export const DAY_STATUS: Record<InspectionDayStatus, { label: string; tone: BadgeTone }> = {
  [InspectionDayStatus.Open]: { label: "Open", tone: BadgeTone.Pending },
  [InspectionDayStatus.Closed]: { label: "Closed", tone: BadgeTone.Good },
  [InspectionDayStatus.Cancelled]: { label: "Cancelled", tone: BadgeTone.Neutral },
};

// "Coming" and "came" are two facts (§B2).
export const VISIT_STATUS: Record<InspectionStatus, { label: string; tone: BadgeTone }> = {
  [InspectionStatus.Scheduled]: { label: "Coming", tone: BadgeTone.Pending },
  [InspectionStatus.Completed]: { label: "Came", tone: BadgeTone.Good },
  [InspectionStatus.NoShow]: { label: "Didn't come", tone: BadgeTone.Bad },
  [InspectionStatus.Cancelled]: { label: "Cancelled", tone: BadgeTone.Neutral },
};

export const ADD_RESULTS: Record<AddResult, { label: string; tone: BadgeTone }> = {
  [AddResult.Added]: { label: "Added", tone: BadgeTone.Good },
  [AddResult.Moved]: { label: "Added: their visit was moved to this day", tone: BadgeTone.Good },
  [AddResult.AlreadyOn]: { label: "Already on the list", tone: BadgeTone.Neutral },
  [AddResult.HasVisit]: { label: "Has another visit", tone: BadgeTone.Pending },
  [AddResult.NotYours]: { label: "Not your buyer any more", tone: BadgeTone.Bad },
  [AddResult.NoSeat]: { label: "No seat left", tone: BadgeTone.Bad },
};

export const EARLIER_VISIT_LABELS: Record<EarlierVisit, string> = {
  [EarlierVisit.Move]: "Move that visit to this day",
  [EarlierVisit.KeepBoth]: "Keep both visits",
};

export const groupDaysContent = {
  title: "Group days",
  description: "Days when many buyers visit an estate together.",
  loading: "Loading group days…",
  empty: "No group days yet. Plan a day when many buyers visit together.",
  repEmpty: "No group days yet. An Owner/Admin plans them; you add your buyers.",
  open: "To come and still to close",
  ended: "Ended",
  plan: "Plan a group day",
  backToInspections: "Back to inspections",
  back: "Back to group days",
  backToDay: "Back to the day",
  stillToClose: "Still to close",
  seats: (taken: number, seats?: number) => (seats === undefined ? people(taken) : taken > seats ? `${people(taken)} for ${seats} seats` : `${taken} of ${seats} seats taken`),

  // Planning and changing
  newTitle: "Plan a group day",
  newDescription: "One estate, one date. Your reps then add the buyers who said yes.",
  changeTitle: "Change this group day",
  changeDescription: "A new date or time moves every buyer who is coming. They will need to be told.",
  ownerOnly: "Only an Owner/Admin can plan or change a group day.",
  estate: "Estate",
  choose: "Choose…",
  when: "Date and start time",
  whenHint: (zone: string) => `The estate's time (${zone}).`,
  meetingPoint: "Where to meet",
  inCharge: "Person in charge",
  inChargeHint: "They can close the day.",
  seatsLabel: "Seats (optional)",
  seatsHint: "Counts buyers and those with them. When it is full, nobody more can be added.",
  note: "Note for your team (optional)",
  save: "Save group day",
  saveChange: "Save changes",
  saved: "Group day saved. Add the buyers who are coming.",
  changed: "Group day changed.",

  // The day
  dayLoading: "Loading the group day…",
  dayTitle: (estate: string) => `Group day at ${estate}`,
  meetAt: "Meet at",
  change: "Change the day",
  cancelDay: "Cancel the day",
  cancelTitle: "Cancel this group day?",
  cancelHint: (count: number) => (count ? `${buyers(count)} coming will be cancelled with it. They will need to be told.` : "Nobody is coming yet."),
  cancelReason: "Why is it cancelled?",
  confirmCancel: "Cancel the day",
  keepDay: "Keep the day",
  cancelled: "Group day cancelled.",
  cancelledBecause: (reason: string) => `Cancelled: ${reason}`,
  addBuyers: "Add buyers",
  buyersTitle: "Buyers",
  yourBuyersTitle: "Your buyers",
  noBuyers: "Nobody is on the list yet. Add the buyers who said yes.",
  noBuyersOfYours: "None of your buyers is on the list yet. Add those who said yes.",
  others: "Seats count everyone's buyers. You see your own.",
  search: "Find a buyer",
  noMatch: "No buyer on this list matches.",
  withThem: (guests: number) => `and ${guests} with them`,
  rep: (name: string) => `With ${name}`,
  notMarked: "Not marked",
  arrived: "Came without a booking",
  offList: "Taken off",
  edit: (name: string) => `Change ${name}`,
  editShort: "Change",

  // One buyer on the day
  guests: "How many come with them?",
  saveGuests: "Save",
  guestsSaved: "Saved.",
  takeOffTitle: "Not coming any more?",
  takeOffHint: "Their visit is cancelled and their seats are free.",
  takeOffReason: "Why? (optional)",
  takeOff: "Take off the list",
  takenOff: "Taken off the list.",
  openBuyer: "Open the buyer",

  // Adding buyers
  addTitle: "Add buyers",
  addDescription: "Add only buyers who said yes. Asking someone doesn't take a seat.",
  buyersLoading: "Loading buyers…",
  noBuyersFound: "No buyers found.",
  found: "Buyers found",
  more: "Only the first 20 are shown. Type a name to find others.",
  chosen: (count: number) => `Chosen: ${buyers(count)}`,
  remove: (name: string) => `Remove ${name}`,
  add: (count: number) => `Add ${buyers(count)}`,
  atMost: (count: number) => `You can add at most ${count} at a time. Add these first, then the others.`,
  optedOut: "Asked not to be contacted",
  results: "What happened",
  resultsSummary: (added: number, all: number) => `${added} of ${all} added.`,
  visitOn: (when: string) => `Has a visit there on ${when}.`,
  chooseVisit: (name: string) => `${name}'s other visit`,
  addThese: (count: number) => `Add ${count === 1 ? "this buyer" : `these ${count} buyers`}`,
  noSeatHint: "An Owner/Admin can raise the number of seats.",
};
