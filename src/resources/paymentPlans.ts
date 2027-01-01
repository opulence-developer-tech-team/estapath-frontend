import { PublicPaymentPlan } from "@/types/paymentPlan";
import { formatMoney, formatPercent } from "@/utils/money";
import { DepositType, InstalmentAmountRule, PlanShape } from "@/utils/enum";

export const paymentPlansContent = {
  title: "Payment plans",
  listLabel: "Payment plans",
  add: "Add plan",
  loading: "Loading payment plans…",
  empty: "No payment plans yet.",
  emptyOwner: "No payment plans yet. Add how buyers can pay: a deposit, then monthly instalments, or outright.",
  offered: "Offered",
  notOffered: "Not offered",
  deposit: "Deposit",
  then: "Then",
  // Form
  addTitle: "Add a payment plan",
  editTitle: (name: string) => `Edit ${name}`,
  shape: "How do buyers pay?",
  shapeInstalments: "A deposit, then monthly",
  shapeOutright: "Everything at once",
  more: "More choices",
  name: "Plan name",
  depositType: "Deposit type",
  depositPercent: "Deposit (%)",
  depositAmount: (currency: string) => `Deposit (${currency})`,
  instalmentCount: "Number of monthly instalments",
  instalmentCountHint: "0 if the buyer pays everything at once.",
  instalmentRule: "Monthly amount",
  instalmentAmount: (currency: string) => `Each instalment (${currency})`,
  badPercent: "Please enter the deposit as a percentage from 0 to 100, for example 30.",
  badAmount: "Please enter the amount as a number, for example 2000000.",
  badCount: "Please enter the number of instalments as a whole number from 0 to 240.",
  save: "Add plan",
  cancel: "Cancel",
  // Card
  edit: "Edit",
  stopOffering: "Stop offering",
  offerAgain: "Offer again",
  remove: "Remove",
  confirmRemove: (name: string) => `Remove the plan ${name}? It is kept in your records but no longer listed.`,
  rowActions: (name: string) => `Actions for ${name}`,
};

// A new plan names itself until somebody types a name: "30% deposit, 12 months".
export const suggestedPlanName = (shape: PlanShape, depositType: DepositType, deposit: string, months: string) => {
  if (shape === PlanShape.Outright) return "Outright";
  const figure = deposit.trim().replace(/\s*%$/, "");
  if (!/^\d[\d,.]*$/.test(figure) || !/^\d{1,3}$/.test(months) || !Number(months)) return "";
  return `${figure}${depositType === DepositType.Percent ? "%" : ""} deposit, ${months} ${months === "1" ? "month" : "months"}`;
};

export const DEPOSIT_TYPE_LABELS: Record<DepositType, string> = {
  [DepositType.Percent]: "Percentage of the price",
  [DepositType.Fixed]: "Fixed amount",
};

export const INSTALMENT_RULE_LABELS: Record<InstalmentAmountRule, string> = {
  [InstalmentAmountRule.EqualSplit]: "Split the balance equally",
  [InstalmentAmountRule.FixedAmount]: "A fixed amount each month",
};

// "30%" or "₦2,000,000".
export const depositText = (plan: PublicPaymentPlan, locale?: string) =>
  plan.depositType === DepositType.Percent
    ? `${formatPercent(plan.depositBasisPoints ?? 0, locale)} of the price`
    : formatMoney(plan.depositMinor ?? 0, plan.currency, locale);

// "12 monthly instalments, the balance split equally", or paid in full.
export const instalmentText = (plan: PublicPaymentPlan, locale?: string) => {
  if (plan.instalmentCount === 0) return "Nothing more: paid in full";
  const count = `${plan.instalmentCount} monthly ${plan.instalmentCount === 1 ? "instalment" : "instalments"}`;
  return plan.instalmentAmountRule === InstalmentAmountRule.FixedAmount
    ? `${count} of ${formatMoney(plan.instalmentAmountMinor ?? 0, plan.currency, locale)}`
    : `${count}, the balance split equally`;
};
