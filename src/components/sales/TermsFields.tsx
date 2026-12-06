"use client";

import { useEffect, useState } from "react";
import Input from "@/components/shared/Input";
import Select from "@/components/shared/Select";
import { useHttp } from "@/hooks/useHttp";
import { ESTATE_API } from "@/constants/estate";
import { DEPOSIT_TYPE_LABELS, INSTALMENT_RULE_LABELS, paymentPlansContent } from "@/resources/paymentPlans";
import { salesContent } from "@/resources/sales";
import { PublicPaymentPlan } from "@/types/paymentPlan";
import { TermsFieldsProps } from "@/types/sale";
import { CUSTOM_TERMS } from "@/utils/terms";
import { DepositType, HttpMethod, InstalmentAmountRule } from "@/utils/enum";
import { placeholders } from "@/resources/placeholders";

const DEPOSIT_TYPES = Object.values(DepositType).map((type) => ({ value: type, label: DEPOSIT_TYPE_LABELS[type] }));
const RULES = Object.values(InstalmentAmountRule).map((rule) => ({ value: rule, label: INSTALMENT_RULE_LABELS[rule] }));

// "How they pay": one of the estate's offered plans, or custom terms typed
// in like a payment plan. Read with readTerms (utils/terms.ts).
export default function TermsFields({ estateId, market, initialPlanId }: TermsFieldsProps) {
  const { sendHttpRequest } = useHttp();
  const [plans, setPlans] = useState<PublicPaymentPlan[]>([]);
  // Null until the estate's plans are loaded.
  const [choice, setChoice] = useState<string | null>(null);
  const [depositType, setDepositType] = useState(DepositType.Fixed);
  const [rule, setRule] = useState(InstalmentAmountRule.EqualSplit);

  useEffect(() => {
    sendHttpRequest({
      requestConfig: { url: ESTATE_API.PAYMENT_PLANS, method: HttpMethod.Get, params: { estateId } },
      successRes: (res) => {
        const offered = (res.data.data.paymentPlans as PublicPaymentPlan[]).filter((plan) => plan.isActive);
        setPlans(offered);
        // The plan used before if still offered, else the first plan, else custom terms.
        setChoice(offered.some((plan) => plan.id === initialPlanId) ? initialPlanId! : (offered[0]?.id ?? CUSTOM_TERMS));
      },
      // Without the plans, custom terms still work.
      errorRes: () => {
        setChoice(CUSTOM_TERMS);
        return false;
      },
    });
  }, [sendHttpRequest, estateId, initialPlanId]);

  if (choice === null) return <p className="text-c14 text-c5b6b80">{salesContent.loadingPlans}</p>;
  const currency = market.currency;

  return (
    <fieldset className="flex flex-col gap-5">
      <Select
        label={salesContent.terms}
        name="termsChoice"
        value={choice}
        onChange={(event) => setChoice(event.target.value)}
        options={[...plans.map((plan) => ({ value: plan.id, label: salesContent.planOption(plan.name) })), { value: CUSTOM_TERMS, label: salesContent.customTerms }]}
      />
      {choice === CUSTOM_TERMS && (
        <div className="flex flex-col gap-5 rounded-c12 border border-ce2e8f0 bg-cf8fafc p-4">
          <Input label={salesContent.termsName} placeholder={placeholders.termsName} name="termsName" maxLength={80} autoComplete="off" />
          <div className="grid gap-5 sm:grid-cols-2">
            <Select label={paymentPlansContent.depositType} name="depositType" value={depositType} onChange={(event) => setDepositType(event.target.value as DepositType)} options={DEPOSIT_TYPES} />
            <Input
              key={depositType}
              label={depositType === DepositType.Percent ? paymentPlansContent.depositPercent : paymentPlansContent.depositAmount(currency)} placeholder={depositType === DepositType.Percent ? placeholders.depositPercent : placeholders.deposit}
              name="deposit"
              inputMode="decimal"
              autoComplete="off"
              className="tabular-nums"
              required
            />
          </div>
          <div className="grid gap-5 sm:grid-cols-2">
            <Input
              label={paymentPlansContent.instalmentCount} placeholder={placeholders.instalmentCount}
              name="instalmentCount"
              type="number"
              inputMode="numeric"
              min="0"
              max="240"
              step="1"
              className="tabular-nums"
              defaultValue={12}
              hint={paymentPlansContent.instalmentCountHint}
              required
            />
            <Select label={paymentPlansContent.instalmentRule} name="instalmentAmountRule" value={rule} onChange={(event) => setRule(event.target.value as InstalmentAmountRule)} options={RULES} />
          </div>
          {rule === InstalmentAmountRule.FixedAmount && (
            <Input label={paymentPlansContent.instalmentAmount(currency)} placeholder={placeholders.instalment} name="instalmentAmount" inputMode="decimal" autoComplete="off" className="tabular-nums" required />
          )}
        </div>
      )}
    </fieldset>
  );
}
