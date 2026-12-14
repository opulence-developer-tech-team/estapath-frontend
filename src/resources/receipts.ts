import { MatchConfidence, MatchReasonKind, ReceiptDuplicateReason, ReceiptWarning } from "@/utils/enum";

// Phase 5c: reading a receipt (11-receipt-design.md §10). Plain words: the
// AI reads, the person checks, a payment is only confirmed against the bank.
export const receiptsContent = {
  title: "Read a receipt with Estapath AI",
  intro: "Choose a screenshot or photo of the receipt, or paste the bank alert. Estapath AI fills in the form; you check it, then record.",
  readPhoto: "Read a receipt",
  readPhotoHint: "A screenshot or photo: JPEG, PNG or WebP, up to 5 MB.",
  pasteAlert: "Paste a bank alert",
  alertLabel: "The bank alert",
  readAlert: "Read the alert",
  cancelPaste: "Cancel",
  alertTooShort: "Paste the whole bank alert first.",
  uploading: "Uploading the receipt…",
  reading: "Estapath AI is reading the receipt…",
  readDone: "Read by Estapath AI. Check every detail against the receipt before you record it.",
  notAReceipt: "This doesn't look like a payment receipt or bank alert, so nothing was filled in. Record the payment by hand, or try another image.",
  fieldHint: "Read by AI: check it",
  notFilled: "Not filled in: check the receipt and type it.",
  readAnother: "Read another receipt",
  privacyNote: "Account, card, BVN and NIN numbers are never read or kept.",
  pending: "Recording it makes a payment waiting to be verified. It is only confirmed after someone checks your bank.",
  matchesTitle: "Who it may be from",
  matchesHint: "Suggested from your records. Choose one, or leave it unmatched for now.",
  noMatch: "No buyer matched. You can record it unmatched and match it later.",
  leaveUnmatched: "Leave unmatched",
  duplicatesTitle: "This may already be recorded",
  openPayment: "Open the payment",
  receivingBank: (bank: string) => `Received by: ${bank}`,
  narration: (text: string) => `Narration: ${text}`,
  // From the buyer page
  buyerCardTitle: "Payment receipt",
  buyerCardHint: "Read a receipt this buyer sent. The form opens filled in, ready to record.",
};

export const CONFIDENCE_LABELS: Record<MatchConfidence, string> = {
  [MatchConfidence.High]: "Strong match",
  [MatchConfidence.Medium]: "Possible match",
  [MatchConfidence.Low]: "Weak match",
};

export const WARNING_TEXT: Record<ReceiptWarning, string> = {
  [ReceiptWarning.NotAReceipt]: "This doesn't look like a payment receipt.",
  [ReceiptWarning.CurrencyMismatch]: "This receipt is in another currency. It can't be recorded from the receipt; record it by hand once you know the amount your bank received.",
  [ReceiptWarning.AmountNotInText]: "The amount read isn't written in the alert. Type the amount yourself.",
  [ReceiptWarning.AmountUnclear]: "The amount couldn't be read clearly. Type it from the receipt.",
  [ReceiptWarning.DateInFuture]: "The date read is in the future, so it wasn't filled in.",
  [ReceiptWarning.DateOld]: "This receipt is over a year old. Check it is a new payment.",
  [ReceiptWarning.DateUnclear]: "The date couldn't be read clearly. Choose it from the receipt.",
  [ReceiptWarning.DetailsRemoved]: "Account, card or ID numbers on it were removed and not kept.",
};

export const DUPLICATE_WHY: Record<ReceiptDuplicateReason, string> = {
  [ReceiptDuplicateReason.SameReceipt]: "the same receipt",
  [ReceiptDuplicateReason.SameAmountDateReference]: "the same amount, day and reference",
};

// Why a buyer is suggested, with money and dates already formatted.
export const matchReason = (kind: MatchReasonKind, money?: string, date?: string, unit?: string) =>
  ({
    [MatchReasonKind.NextInstalment]: `The amount is the next instalment${money ? ` (${money}${date ? `, due ${date}` : ""})` : ""}.`,
    [MatchReasonKind.OverdueInstalments]: "The amount clears what is overdue.",
    [MatchReasonKind.FullBalance]: "The amount is the full balance.",
    [MatchReasonKind.SameName]: "The sender's name is the buyer's name.",
    [MatchReasonKind.CloseName]: "The sender's name is close to the buyer's name.",
    [MatchReasonKind.NarrationName]: "The narration mentions the buyer's name.",
    [MatchReasonKind.NarrationUnit]: `The narration mentions ${unit ?? "the unit"}.`,
    [MatchReasonKind.ChosenBuyer]: "You read it from this buyer's page.",
  })[kind];

export const duplicateLine = (money: string, date: string, why: string) => `${money} on ${date}: ${why}.`;
