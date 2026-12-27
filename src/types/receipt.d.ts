import { MatchConfidence, MatchReasonKind, ReceiptDuplicateReason, ReceiptInputKind, ReceiptWarning } from "@/utils/enum";
import { PublicReceipt, ReceiptUploadData } from "@/types/payment";

// Mirrors IPublicReceiptRead in estapath-backend/src/receipt/interface.ts.
export interface ReceiptFields {
  amountMinor: number | null;
  currency: string | null;
  paidOn: string | null;
  paidTime: string | null;
  senderName: string | null;
  receivingBank: string | null;
  reference: string | null;
  narration: string | null;
}

export interface ReceiptMatchReason {
  kind: MatchReasonKind;
  amountMinor?: number;
  dueDate?: string;
  unitLabel?: string;
}

export interface ReceiptMatch {
  buyer: { id: string; name: string };
  sale?: { id: string; unitLabel: string; estateName: string };
  points: number;
  confidence: MatchConfidence;
  reasons: ReceiptMatchReason[];
}

export interface ReceiptReadDuplicate {
  // No id or reference for a payment this person may not open.
  paymentId?: string;
  amountMinor: number;
  currency: string;
  paidAt: string;
  reference?: string;
  why: ReceiptDuplicateReason;
}

export interface ReceiptRead {
  suggestionId: string;
  input: ReceiptInputKind;
  isReceipt: boolean;
  read: ReceiptFields;
  confidence: { amount: MatchConfidence; date: MatchConfidence };
  warnings: ReceiptWarning[];
  matches: ReceiptMatch[];
  duplicates: ReceiptReadDuplicate[];
  receipt?: PublicReceipt;
  expiresAt: string;
}

// A read handed from the buyer page to the record form (sessionStorage).
export interface ReceiptHandover {
  read: ReceiptRead;
  upload: ReceiptUploadData | null;
}
