import { DepositType, InstalmentAmountRule, PlanFrequency } from "@/utils/enum";
import { OrganizationMarket, PublicEstate } from "@/types/estate";

// Mirrors IPublicPaymentPlan in estapath-backend/src/paymentPlan/interface.ts.
export interface PublicPaymentPlan {
  id: string;
  estateId: string;
  name: string;
  depositType: DepositType;
  depositMinor?: number;
  depositBasisPoints?: number;
  instalmentCount: number;
  instalmentAmountRule: InstalmentAmountRule;
  instalmentAmountMinor?: number;
  frequency: PlanFrequency;
  currency: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface PaymentPlansPanelProps {
  estate: PublicEstate;
  onChange: () => void;
}

export interface PaymentPlanFormProps {
  estateId: string;
  market: OrganizationMarket;
  plan?: PublicPaymentPlan;
  onSaved: () => void;
  onCancel: () => void;
}

export interface PaymentPlanCardProps {
  plan: PublicPaymentPlan;
  locale: string;
  canChange: boolean;
  busy: boolean;
  onEdit: () => void;
  onActive: (isActive: boolean) => void;
  onRemove: () => void;
}
