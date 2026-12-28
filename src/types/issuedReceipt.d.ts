import { SentQuestion } from "@/types/today";
import { DayPurpose, MessageLanguage, PaperPurpose } from "@/utils/enum";
import { ReceiptStanding } from "@/utils/paperEnum";

// Mirrors src/issuedReceipt/interface.ts in the backend: the receipt in
// words, the same the file prints.
export interface ReceiptPaper {
  forLine: string;
  title: string;
  number: string;
  madeOn: string;
  replaces?: string;
  amount: string;
  amountInWords: string;
  rows: { label: string; value: string }[];
  notes: string[];
  company: { name: string; phone?: string; address?: string; registrationNumber?: string };
}

export interface IssuedReceipt {
  id: string;
  paymentId: string;
  buyer: { id: string; name: string };
  number: string;
  standing: ReceiptStanding;
  replacedBy?: string;
  createdAt: string;
  madeBy: string;
  paper: ReceiptPaper;
}

export interface PaymentReceiptsData {
  canMake: boolean;
  why?: string;
  canNamePlot: boolean;
  // The buyer's name was put right since: an Owner/Admin may make it again.
  canCorrectName: boolean;
  buyer?: { id: string; name: string };
  receipts: ListedReceipt[];
}

// Mirrors IPaperMessage: what a person needs to send it from their phone.
export interface PaperMessage {
  purpose: PaperPurpose | DayPurpose;
  optedOut: boolean;
  texts: { code: MessageLanguage; label: string; text: string }[];
  phoneE164?: string;
  whatsapp?: string;
  sms?: string;
  quietUntil?: string;
}

export interface ListedReceipt extends IssuedReceipt {
  // The buyer holds it, it is no longer true, and nobody has told them.
  needsTelling: boolean;
  message?: PaperMessage;
}

// Mirrors IReceiptToTell, for the payment, the buyer and Today.
export interface ReceiptToTell {
  id: string;
  paymentId: string;
  number: string;
  buyer: { id: string; name: string };
  canReplace: boolean;
}

// What a message from the person's own phone is about, and to whom.
export interface SentAbout {
  buyer: { id: string; name: string };
  // Which one, for the server.
  ref: { issuedReceiptId?: string; statementId?: string; inspectionDayId?: string; dayVersion?: number };
}

// A paper of ours on its way to a buyer: a receipt, or a statement.
export interface SendablePaper extends SentAbout {
  // What the timeline says when the file itself was shared.
  headline: string;
  fileUrl: string;
  fileName: string;
  shareLabel: string;
  downloadLabel: string;
}

export interface PaperTextProps extends Omit<PaperSendProps, "paper"> {
  paper: SentAbout;
  buyerAsked: boolean;
  onSent?: () => void;
}

export interface PaperSendProps {
  paper: SendablePaper;
  message: PaperMessage;
  // Read from the server less than a minute ago? Reads again when not.
  isFresh: () => boolean;
  onAsk: (question: SentQuestion) => void;
}
