import { BuyerStage, PaymentStatus } from "@/utils/enum";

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

export interface SearchResults {
  buyers: SearchBuyer[];
  sales: SearchSale[];
  payments: SearchPayment[];
}

export interface SearchPanelProps {
  // Called when a result is chosen (the phone dialog closes).
  onChoose?: () => void;
  // The phone dialog shows results below the field, full width; the header
  // field shows them in a popover.
  inDialog?: boolean;
}
