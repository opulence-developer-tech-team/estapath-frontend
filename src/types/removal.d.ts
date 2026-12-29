import { RemovalBlock } from "@/utils/enum";

// Mirrors IRemovalPreview in estapath-backend/src/buyerRemoval/interface.ts.
export interface RemovalBlocker {
  block: RemovalBlock;
  message: string;
  saleId?: string;
  paymentId?: string;
  inspectionId?: string;
  inspectionDayId?: string;
  importId?: string;
  chatImportId?: string;
}

export interface RemovalPreview {
  buyer: { id: string; name: string };
  version: string;
  blockers: RemovalBlocker[];
  keepUntil?: string;
  cancelledPaidMinor: number;
  currency: string;
  dayNotes: { inspectionDayId: string; startsAt: string; note: string }[];
}

// GET /buyer-removals: never a name.
export interface BuyerRemoval {
  id: string;
  buyerId: string;
  requestedAt: string;
  requestedBy?: string;
  plots: string[];
  finishedAt?: string;
  sharedUntil?: string;
  lockedUntil?: string;
  erasedAt?: string;
}

export interface RemovalPage {
  removals: BuyerRemoval[];
  nextCursor: string | null;
}

export interface HiddenBuyer {
  id: string;
  name: string;
  hiddenAt: string;
}

export interface HiddenPage {
  buyers: HiddenBuyer[];
  nextCursor: string | null;
}

export interface LockedRecord {
  name?: string;
  phoneE164?: string;
  senderNames: string[];
  photoIds: string[];
  keptUntil: string;
  openUntil: string;
}
