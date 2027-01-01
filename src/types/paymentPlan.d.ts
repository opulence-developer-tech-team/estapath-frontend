import { DepositType, InstalmentAmountRule, PlanFrequency, PlanShape } from "@/utils/enum";
import { InSetup } from "@/types/setup";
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

// The plan form's fields as typed.
export interface KeptPlan {
  shape: PlanShape;
  depositType: DepositType;
  deposit: string;
  months: string;
  rule: InstalmentAmountRule;
  monthly: string;
  name: string | null;
}

export interface PaymentPlanFormProps {
  estateId: string;
  market: OrganizationMarket;
  plan?: PublicPaymentPlan;
  // On the estate's Payment plans tab.
  onSaved?: () => void;
  onCancel?: () => void;
  setup?: InSetup<KeptPlan>;
  // A plot's price, to say what the plan means for it.
  examplePriceMinor?: number | null;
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
