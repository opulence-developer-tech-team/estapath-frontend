import { ROUTES } from "@/constants/auth";
import { newSalePage } from "@/constants/sale";
import { setupContent } from "@/resources/setup";
import { FirstPaymentAt, Setup } from "@/types/setup";
import { SetupStep, SetupStepState } from "@/utils/enum";

// The steps nobody can sell without, in order.
export const REQUIRED_STEPS = [SetupStep.Company, SetupStep.Estate, SetupStep.Units, SetupStep.Plan] as const;

export const stepState = (setup: Setup, step: SetupStep) => setup.steps.find((one) => one.step === step)?.state;

// The first required step that is missing, or null: all four are there.
export const missingStep = (setup: Setup) => REQUIRED_STEPS.find((step) => stepState(setup, step) !== SetupStepState.Done) ?? null;

// A company from before Part 8.2, a closed list, or one that has its four
// things and its first payment already: Home, not setup.
export const nothingToSetUp = (setup: Setup | null) => !setup || setup.finished || (missingStep(setup) === null && setup.firstPayment === null);

// The first payment's one button follows the records (correction 9).
export const firstPaymentAction = (at: FirstPaymentAt | null): { label: string; href: string; for?: string } => {
  if (at?.sale) return { label: setupContent.recordPayment, href: `${ROUTES.PAYMENT_NEW}?${new URLSearchParams({ buyerId: at.sale.buyerId, saleId: at.sale.id })}` };
  if (at?.buyer) return { label: setupContent.recordSale, href: newSalePage(at.buyer.id), for: at.buyer.name };
  return { label: setupContent.addBuyer, href: ROUTES.BUYER_NEW };
};
