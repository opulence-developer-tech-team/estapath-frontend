import { formText } from "@/utils/auth";
import { toBasisPoints, toMinorUnits } from "@/utils/money";
import { paymentPlansContent } from "@/resources/paymentPlans";
import { TermsBody } from "@/types/sale";
import { DepositType, InstalmentAmountRule } from "@/utils/enum";

// The form value of "how they pay" when custom terms are chosen (a plan's
// value is its id).
export const CUSTOM_TERMS = "custom";

// The terms in a sale or plan-change form (TermsFields): a plan's id, or the
// custom terms read like a payment plan's. A problem in words, or the body.
export const readTerms = (form: FormData, currency: string): { problem: string } | { body: TermsBody } => {
  const choice = formText(form, "termsChoice");
  if (choice && choice !== CUSTOM_TERMS) return { body: { paymentPlanId: choice } };

  const depositType = formText(form, "depositType") as DepositType;
  const percent = depositType === DepositType.Percent;
  const deposit = percent ? toBasisPoints(formText(form, "deposit")) : toMinorUnits(formText(form, "deposit"), currency);
  const countText = formText(form, "instalmentCount");
  const instalmentCount = /^\d+$/.test(countText) ? Number(countText) : null;
  const rule = formText(form, "instalmentAmountRule") as InstalmentAmountRule;
  const fixedMonthly = rule === InstalmentAmountRule.FixedAmount;
  const instalment = fixedMonthly ? toMinorUnits(formText(form, "instalmentAmount"), currency) : null;

  if (deposit === null) return { problem: percent ? paymentPlansContent.badPercent : paymentPlansContent.badAmount };
  if (instalmentCount === null || instalmentCount > 240) return { problem: paymentPlansContent.badCount };
  if (fixedMonthly && instalment === null) return { problem: paymentPlansContent.badAmount };

  const name = formText(form, "termsName");
  return {
    body: {
      terms: {
        ...(name && { name }),
        depositType,
        ...(percent ? { depositBasisPoints: deposit } : { depositMinor: deposit }),
        instalmentCount,
        instalmentAmountRule: rule,
        ...(fixedMonthly && { instalmentAmountMinor: instalment ?? undefined }),
      },
    },
  };
};
