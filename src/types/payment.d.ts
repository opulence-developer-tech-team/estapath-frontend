import { ReceiptToTell } from "@/types/issuedReceipt";
import { HistoryView, PaymentEventType, PaymentList, PaymentStatus, VerificationStatus } from "@/utils/enum";
import { SaleInstalment } from "@/types/sale";

// Mirrors IPublicStoredFile in estapath-backend/src/storedFile/interface.ts.
export interface PublicReceipt {
  id: string;
  mimeType: string;
  sizeBytes: number;
  sha256: string;
  originalName?: string;
  createdAt: string;
}

// Mirrors IReceiptDuplicate: a payment already carrying the same receipt.
export interface ReceiptDuplicate {
  // None for a payment this person may not open.
  paymentId?: string;
  amountMinor: number;
  currency: string;
  paidAt: string;
}

export interface ReceiptUploadData {
  file: PublicReceipt;
  duplicates: ReceiptDuplicate[];
}

// Mirrors IPublicPayment in estapath-backend/src/payment/interface.ts.
// POST /payments answered possible_duplicate (A1): the earlier payment.
export interface PossibleDuplicate {
  id: string;
  amountMinor: number;
  paidAt: string;
  reference: string | null;
  recordedAt: string;
}

export interface PublicPayment {
  id: string;
  amountMinor: number;
  currency: string;
  paidAt: string;
  method: string;
  reference?: string;
  source: string;
  // IMP-0001 when the payment came from an import (phase 5b).
  importCode?: string;
  createdAt: string;
  recordedBy: { id: string; name: string };
  sender: { name?: string; bank?: string; accountLast4?: string; isAnonymised: boolean };
  verificationStatus: VerificationStatus;
  status: PaymentStatus;
  currentVerificationEventId?: string;
  currentMatchEventId?: string;
  isMatched: boolean;
  buyer?: { id: string; name: string };
  sale?: { id: string; unitLabel: string; isActive: boolean };
  appliedMinor: number;
  creditMinor: number;
  unappliedMinor: number;
  reversedMinor: number;
  refundedMinor: number;
  refundableMinor: number;
  remainingMinor: number;
  receipt?: PublicReceipt;
  // No id or reference for one this person may not open.
  possibleDuplicates: { id?: string; amountMinor: number; paidAt: string; reference?: string }[];
}

// Mirrors IPublicPaymentEvent.
export interface PublicPaymentEvent {
  id: string;
  type: PaymentEventType;
  createdAt: string;
  effectiveAt: string;
  supersedesEventId?: string;
  reason?: string;
  actorName?: string;
  buyer?: { id: string; name: string };
  sale?: { id: string; unitLabel: string };
  // Matched to a buyer this person may not open: no name, sale or reason.
  isAnotherBuyer?: boolean;
  amountMinor?: number;
  refund?: { method: string; payoutReference: string; paidOutAt: string };
}

export interface PaymentDetailData {
  payment: PublicPayment;
  events: PublicPaymentEvent[];
  receiptsToTell: ReceiptToTell[];
}

// Mirrors ISalePosition in estapath-backend/src/ledger/interface.ts.
export interface SalePosition {
  saleId: string;
  asOf: string;
  view: HistoryView;
  instalments: (Omit<SaleInstalment, "id" | "isDeposit" | "state"> & { instalmentId: string; isOverdue: boolean })[];
  dueMinor: number;
  paidMinor: number;
  balanceMinor: number;
  creditMinor: number;
  overdueMinor: number;
  overdueSince?: string;
  nextDueDate?: string;
  reversedMinor: number;
  refundedMinor: number;
  isFullyPaid: boolean;
}

// GET /payments: one list (the page's default when none is asked).
export interface PaymentListPage {
  list: PaymentList;
  payments: PublicPayment[];
  total: number;
}
