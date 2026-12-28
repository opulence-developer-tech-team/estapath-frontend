import { BadgeTone } from "@/utils/enum";
import { ReceiptStanding } from "@/utils/paperEnum";

// Receipts we give a buyer (17 Part A). The receipt's own words come from
// the server, so the screen, the file and the message can't differ.
export const STANDING_LABELS: Record<ReceiptStanding, string> = {
  [ReceiptStanding.Valid]: "Valid",
  [ReceiptStanding.Replaced]: "Replaced",
  [ReceiptStanding.NotValid]: "No longer valid",
};
export const STANDING_TONES: Record<ReceiptStanding, BadgeTone> = {
  [ReceiptStanding.Valid]: BadgeTone.Good,
  [ReceiptStanding.Replaced]: BadgeTone.Neutral,
  [ReceiptStanding.NotValid]: BadgeTone.Bad,
};

export const issuedReceiptsContent = {
  back: "Back to the payment",
  title: "Receipt for the buyer",
  description: "Proof of one confirmed payment, to give to the buyer.",
  loading: "Loading the receipt…",
  // None yet
  none: (buyer: string) => `No receipt has been made for ${buyer} yet.`,
  noneHint: "It is made from what the payment says now, and it never changes afterwards.",
  make: "Make the receipt",
  makeNew: "Make the new receipt",
  made: (number: string) => `Receipt ${number} is ready.`,
  // Not true any more
  notValid: (number: string) => `Receipt ${number} is no longer true: the payment was changed after it was made.`,
  notValidNew: "Make a new one that replaces it.",
  // Two reasons to make it again
  namePlot: "This receipt says the money is held. It is on a plot now, and a new receipt can say so.",
  makeNamePlot: "Make one that names the plot",
  nameChanged: (now: string) => `The buyer's name is now ${now}. The receipt still has the name it was made with.`,
  makeNameCorrected: "Make one with the new name",
  // The receipt
  receiptNumber: (number: string) => `Receipt number ${number}`,
  madeOn: (date: string) => `Made on ${date}`,
  madeBy: (name: string) => `Made by ${name}`,
  replacedBy: (number: string) => `Replaced by receipt ${number}.`,
  download: "Download",
  downloadNumber: (number: string) => `Download receipt ${number}`,
  preparing: "Getting the file ready…",
  fileName: (number: string) => `Payment receipt ${number}.pdf`,
  fileFailed: "The file didn't come. Check your connection and try again.",
  tryAgain: "Try again",
  // Sharing it (17 §A6)
  share: "Share the receipt",
  forChat: "For",
  chooseChat: "Choose this chat.",
  noShare: "This browser can't share a file. Download it, then send it from there.",
  shareFailed: "The file couldn't be shared here. Download it, then send it from there.",
  asText: "Send as text",
  asTextHint: "For a buyer who can't open a file.",
  textLabel: "The words that will be sent",
  language: "Language",
  buyerAsked: "The buyer asked me for this",
  optedOut: (buyer: string) => `${buyer} asked not to be contacted. Share it only if they asked you for it. This is recorded, with your name.`,
  checkingAgain: "Checking that it is still true. Tap again in a moment.",
  // No longer true, and shared (17 §A2)
  tellTitle: "Tell the buyer",
  holds: (buyer: string, number: string) => `${buyer} holds receipt ${number}, which is no longer true.`,
  shareNewer: "Share the new receipt below, or tell them it is no longer valid.",
  tellNow: "There is no new receipt to give them. Tell them it is no longer valid.",
  makeFirst: "Make the new receipt and share it, or tell them this one is no longer valid.",
  told: "I've told them",
  toldSaved: "Saved on the buyer's timeline.",
  warnings: "Receipts no longer true",
  open: "Open the receipt",
  openFor: (buyer: string, number: string) => `Open the receipt: ${number}, for ${buyer}`,
  // Older ones
  earlier: "Earlier receipts",
  earlierLine: (number: string, buyer: string) => `${number}, for ${buyer}`,
} as const;
