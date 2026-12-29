import { BuyerRef } from "@/types/shared";
import { DepositType, InstalmentAmountRule, InstalmentState, PlanFrequency, SaleStatus } from "@/utils/enum";
import { OrganizationMarket } from "@/types/estate";
import { PublicPayment } from "@/types/payment";

// Mirrors IPlanSnapshot in estapath-backend/src/sale/interface.ts.
export interface SalePlan {
  paymentPlanId?: string;
  name: string;
  depositType: DepositType;
  depositMinor?: number;
  depositBasisPoints?: number;
  instalmentCount: number;
  instalmentAmountRule: InstalmentAmountRule;
  instalmentAmountMinor?: number;
  frequency: PlanFrequency;
  firstDueDate: string;
}

// Mirrors IPublicSaleFigures.
export interface SaleFigures {
  dueMinor: number;
  paidMinor: number;
  balanceMinor: number;
  creditMinor: number;
  overdueMinor: number;
  overdueCount: number;
  overdueSince?: string;
  nextDueDate?: string;
  nextDueMinor?: number;
  refundedMinor: number;
  reversedMinor: number;
  isFullyPaid: boolean;
}

// Mirrors IPublicInstalment.
export interface SaleInstalment {
  id: string;
  sequence: number;
  isDeposit: boolean;
  dueDate: string;
  amountDueMinor: number;
  paidMinor: number;
  owedMinor: number;
  state: InstalmentState;
}

// Mirrors IPublicSale.
export interface PublicSale {
  id: string;
  buyer: BuyerRef;
  // details: the unit's house details on one line ("3 bed · 4 bath · duplex …").
  unit: { id: string; label: string; details?: string };
  estate: { id: string; name: string };
  priceMinor: number;
  depositMinor: number;
  currency: string;
  saleDate: string;
  plan: SalePlan;
  status: SaleStatus;
  isActive: boolean;
  cancelledAt?: string;
  cancelReason?: string;
  createdAt: string;
  figures: SaleFigures;
  instalments: SaleInstalment[];
}

// A confirmed payment holding money on the buyer, not on any sale (Q23).
export interface HeldPayment {
  id: string;
  unappliedMinor: number;
  paidAt: string;
}

// GET /sales?buyerId=: the buyer's sales and the money held on them.
export interface BuyerSalesData {
  sales: PublicSale[];
  unappliedMinor: number;
  heldPayments: HeldPayment[];
}

// GET /sales/:id and the money POSTs' answers.
export interface SaleDetailData {
  sale: PublicSale;
  unappliedMinor: number;
  appliedMinor?: number;
}

// A schedule line before it is saved (the preview).
export interface ScheduleLine {
  sequence: number;
  kind: string;
  dueDate: string;
  amountDueMinor: number;
}

export interface SalePreview {
  unit: { id: string; label: string; priceMinor: number };
  estate: { id: string; name: string };
  currency: string;
  priceMinor: number;
  depositMinor: number;
  terms: SalePlan;
  instalments: ScheduleLine[];
  unappliedMinor: number;
}

export interface PlanChangePreview {
  currency: string;
  priceMinor: number;
  depositMinor: number;
  keptDueMinor: number;
  terms: SalePlan;
  kept: { sequence: number; dueDate: string; amountDueMinor: number; paidMinor: number }[];
  instalments: ScheduleLine[];
  creditMinor: number;
}

// The terms the API takes: a plan's id, or custom terms.
export interface TermsBody {
  paymentPlanId?: string;
  terms?: {
    name?: string;
    depositType: DepositType;
    depositMinor?: number;
    depositBasisPoints?: number;
    instalmentCount: number;
    instalmentAmountRule: InstalmentAmountRule;
    instalmentAmountMinor?: number;
  };
}

export interface TermsFieldsProps {
  estateId: string;
  market: OrganizationMarket;
  // The plan chosen before (plan change): preselected.
  initialPlanId?: string;
}

export interface SchedulePreviewProps {
  lines: { key: string; label: string; dueDate: string; amountMinor: number; note?: string }[];
  currency: string;
  locale: string;
  totalLabel: string;
}

export interface SaleCardProps {
  sale: PublicSale;
  locale: string;
}

export interface SaleIdProps {
  saleId: string;
}

// GET /sales/:id/payments.
export interface SalePaymentsAnswer {
  payments: PublicPayment[];
}

export interface SalePaymentsProps {
  sale: PublicSale;
  timezone: string;
  locale: string;
  version: number;
  // The web server's list, for the first render only (doc 10 §8).
  initial?: PublicPayment[] | null;
}

export interface BuyerSalesCardProps {
  buyerId: string;
  version: number;
  offerRecordSale?: boolean;
  // The web server's answers, for the first render only (doc 10 §8).
  initial?: BuyerSalesData | null;
  initialMarket?: OrganizationMarket | null;
}
