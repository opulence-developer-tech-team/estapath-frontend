// Phase 5c: receipt reading (estapath-backend/docs/architecture/11-receipt-design.md).
// Relative to /api/v1.
export const RECEIPT_API = {
  READ: "/receipts/read",
} as const;

// A receipt or bank alert is a transfer: the method the form starts on.
export const RECEIPT_METHOD = "bank_transfer";
// The longest bank alert the API reads.
export const RECEIPT_TEXT_MAX = 4000;
// A read on the buyer page, handed to the record form for this tab only.
export const receiptHandoverKey = (suggestionId: string) => `receipt-read:${suggestionId}`;
