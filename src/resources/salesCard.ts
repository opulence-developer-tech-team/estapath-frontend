import { InstalmentState, SaleStatus } from "@/utils/enum";

// What a buyer's page says about their sales; the rest is in sales.ts.

export const SALE_STATUS_LABELS: Record<SaleStatus, string> = {
  [SaleStatus.OnTrack]: "On track",
  [SaleStatus.Overdue]: "Overdue",
  [SaleStatus.FullyPaid]: "Fully paid",
  [SaleStatus.Cancelled]: "Cancelled",
};

export const INSTALMENT_STATE_LABELS: Record<InstalmentState, string> = {
  [InstalmentState.Paid]: "Paid",
  [InstalmentState.PartPaid]: "Part paid",
  [InstalmentState.Overdue]: "Overdue",
  [InstalmentState.Upcoming]: "To come",
};

export const salesCardContent = {
  // Buyer page
  cardTitle: "Sales",
  recordSale: "Record a sale",
  noSalesOwner: "No sale yet. When the buyer agrees, record the sale: the unit, the price and how they pay.",
  noSalesRep: "No sale yet. An Owner/Admin records the sale.",
  // The buyer page: money held on the buyer, not yet on a sale (Q23).
  heldOnBuyer: (amount: string) => `${amount} held for this buyer, not yet on a sale`,
  heldPayment: (amount: string, date: string) => `${amount} from the payment of ${date}`,
  heldRecordSale: "Record a sale with this money",
  heldOwnerHint: "Recording a sale offers to apply it to the deposit and instalments.",
  heldRepHint: "An Owner/Admin can put it on a sale.",
  // Schedule rows
  deposit: "Deposit",
  instalment: (sequence: number) => `Instalment ${sequence}`,
  saleTitle: (unit: string) => `Unit ${unit}`,
  balance: "Balance",
  nextDue: "Next due",
};

export const salesCardAbout = {
  // The buyer page: money held on the buyer.
  heldOnBuyer: "Confirmed money from this buyer that isn't on any sale yet. Payments waiting to be verified aren't counted.",
};
