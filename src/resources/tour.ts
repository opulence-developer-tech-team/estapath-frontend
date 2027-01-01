import { TourCard } from "@/utils/enum";

// An invited sales rep's first look at Today (doc 19 §C). Fetched after Today
// is shown, with the sheet.
export const tourContent = {
  step: (at: number, of: number) => `${at} of ${of}`,
  skip: "Skip",
  back: "Back",
  next: "Next",
  start: "Start",
};

export const TOUR_WORDS: Record<TourCard, { title: string; text: string }> = {
  [TourCard.Today]: { title: "Start with Today", text: "The buyers to call or message, most urgent first." },
  [TourCard.Buyer]: { title: "Everything about a buyer", text: "Calls, visits and messages in one place. Write down what was said." },
  [TourCard.Payment]: { title: "When a buyer pays", text: "Record it with the receipt. Someone in the office checks it against the bank." },
  [TourCard.Gate]: { title: "On a group day", text: "At the gate, tick each person who comes." },
};

// The little pictures: made up, and hidden from screen readers.
export const tourPicture = {
  callBack: "Call back · 3",
  firstBuyer: "Chidinma Eze",
  secondBuyer: "Tunde Bello",
  call: "Call",
  message: "Message",
  whatsapp: "WhatsApp",
  visited: "Yesterday · Visited the site",
  recordPayment: "Record a payment",
  amountMinor: 875_000_00,
  waiting: "Waiting to be verified",
  groupDay: "Saturday visit · 14 coming",
  firstGuest: "Ngozi Obi",
  secondGuest: "Emeka Udo",
  came: "Came",
  tick: "Tick",
};
