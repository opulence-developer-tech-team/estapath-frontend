import { BuyerStage, PaymentStatus } from "@/utils/enum";
import { ReceiptStanding } from "@/utils/paperEnum";

// Mirrors ISearchResults in estapath-backend/src/search/interface.ts.
export interface SearchBuyer {
  id: string;
  name: string;
  phoneE164?: string;
  stage: BuyerStage;
}

export interface SearchSale {
  id: string;
  unitLabel: string;
  isActive: boolean;
  buyer: { id: string; name: string };
}

export interface SearchPayment {
  id: string;
  amountMinor: number;
  currency: string;
  paidAt: string;
  reference?: string;
  senderName?: string;
  status: PaymentStatus;
}

// A receipt we gave, found by its number (17 §A3).
export interface SearchReceipt {
  id: string;
  number: string;
  paymentId: string;
  buyer: { id: string; name: string };
  amountMinor: number;
  currency: string;
  standing: ReceiptStanding;
}

export interface SearchResults {
  buyers: SearchBuyer[];
  sales: SearchSale[];
  payments: SearchPayment[];
  receipts: SearchReceipt[];
  // What was typed could be a receipt's number with a digit misheard.
  note?: string;
}

export interface SearchPanelProps {
  // Called when a result is chosen (the phone dialog closes).
  onChoose?: () => void;
  // The phone dialog shows results below the field, full width; the header
  // field shows them in a popover.
  inDialog?: boolean;
}

// The results under the field, for what is typed in it.
export interface SearchFoundProps {
  text: string;
  onChoose: () => void;
}
