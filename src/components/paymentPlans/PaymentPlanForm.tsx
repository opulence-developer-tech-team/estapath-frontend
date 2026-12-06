"use client";

import { SubmitEvent, useState } from "react";
import Button from "@/components/shared/Button";
import FormError from "@/components/shared/FormError";
import Input from "@/components/shared/Input";
import Select from "@/components/shared/Select";
import { useHttp } from "@/hooks/useHttp";
import { ESTATE_API, paymentPlanApi } from "@/constants/estate";
import { sharedContent } from "@/resources/shared";
import { DEPOSIT_TYPE_LABELS, INSTALMENT_RULE_LABELS, paymentPlansContent } from "@/resources/paymentPlans";
import { PaymentPlanFormProps } from "@/types/paymentPlan";
import { formText } from "@/utils/auth";
import { fromBasisPoints, fromMinorUnits, toBasisPoints, toMinorUnits } from "@/utils/money";
import { ButtonVariant, DepositType, HttpMethod, InstalmentAmountRule, PlanFrequency } from "@/utils/enum";
import { placeholders } from "@/resources/placeholders";

const DEPOSIT_TYPES = Object.values(DepositType).map((type) => ({ value: type, label: DEPOSIT_TYPE_LABELS[type] }));
const RULES = Object.values(InstalmentAmountRule).map((rule) => ({ value: rule, label: INSTALMENT_RULE_LABELS[rule] }));

// Add a payment plan, or edit one (when `plan` is given). Only the amount
// for the chosen deposit type and monthly rule is shown and sent.
export default function PaymentPlanForm({ estateId, market, plan, onSaved, onCancel }: PaymentPlanFormProps) {
  const { sendHttpRequest, isLoading, error } = useHttp();
  const [formError, setFormError] = useState<string | null>(null);
  const [depositType, setDepositType] = useState(plan?.depositType ?? DepositType.Percent);
  const [rule, setRule] = useState(plan?.instalmentAmountRule ?? InstalmentAmountRule.EqualSplit);
  const currency = market.currency;

  const handleSubmit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const percent = depositType === DepositType.Percent;
    const deposit = percent ? toBasisPoints(formText(form, "deposit")) : toMinorUnits(formText(form, "deposit"), currency);
    const countText = formText(form, "instalmentCount");
    const instalmentCount = /^\d+$/.test(countText) ? Number(countText) : null;
    const fixedMonthly = rule === InstalmentAmountRule.FixedAmount;
    const instalment = fixedMonthly ? toMinorUnits(formText(form, "instalmentAmount"), currency) : null;

    const problem =
      deposit === null
        ? percent
          ? paymentPlansContent.badPercent
          : paymentPlansContent.badAmount
        : instalmentCount === null || instalmentCount > 240
          ? paymentPlansContent.badCount
          : fixedMonthly && instalment === null
            ? paymentPlansContent.badAmount
            : null;
    setFormError(problem);
    if (problem) return;

    const fields = {
      name: formText(form, "name"),
      depositType,
      ...(percent ? { depositBasisPoints: deposit } : { depositMinor: deposit }),
      instalmentCount,
      instalmentAmountRule: rule,
      ...(fixedMonthly && { instalmentAmountMinor: instalment }),
      frequency: PlanFrequency.Monthly,
    };
    sendHttpRequest({
      requestConfig: plan
        ? { url: paymentPlanApi(plan.id), method: HttpMethod.Patch, body: fields }
        : { url: ESTATE_API.PAYMENT_PLANS, method: HttpMethod.Post, body: { estateId, ...fields } },
      successRes: onSaved,
    });
  };

  const title = plan ? paymentPlansContent.editTitle(plan.name) : paymentPlansContent.addTitle;
  const depositValue =
    plan?.depositType === depositType
      ? depositType === DepositType.Percent
        ? fromBasisPoints(plan.depositBasisPoints ?? 0)
        : fromMinorUnits(plan.depositMinor ?? 0, plan.currency)
      : undefined;

  return (
    <form onSubmit={handleSubmit} aria-label={title} className="flex flex-col gap-5 rounded-c12 border border-c1a5c48 bg-cffffff p-4 shadow-card sm:p-6" noValidate>
      <h3 className="text-c18 font-inter-700 text-c0f172a">{title}</h3>
      <FormError message={formError ?? error} />
      <Input label={paymentPlansContent.name} placeholder={placeholders.planName} name="name" defaultValue={plan?.name} required maxLength={80} autoComplete="off" />
      <div className="grid gap-5 sm:grid-cols-2">
        <Select
          label={paymentPlansContent.depositType}
          name="depositType"
          value={depositType}
          onChange={(event) => setDepositType(event.target.value as DepositType)}
          options={DEPOSIT_TYPES}
        />
        {/* Keyed so switching type starts the amount afresh. */}
        <Input
          key={depositType}
          label={depositType === DepositType.Percent ? paymentPlansContent.depositPercent : paymentPlansContent.depositAmount(currency)} placeholder={depositType === DepositType.Percent ? placeholders.depositPercent : placeholders.deposit}
          name="deposit"
          inputMode="decimal"
          autoComplete="off"
          className="tabular-nums"
          defaultValue={depositValue}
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
          defaultValue={plan?.instalmentCount ?? 12}
          hint={paymentPlansContent.instalmentCountHint}
          required
        />
        <Select
          label={paymentPlansContent.instalmentRule}
          name="instalmentAmountRule"
          value={rule}
          onChange={(event) => setRule(event.target.value as InstalmentAmountRule)}
          options={RULES}
        />
      </div>
      {rule === InstalmentAmountRule.FixedAmount && (
        <Input
          label={paymentPlansContent.instalmentAmount(currency)} placeholder={placeholders.instalment}
          name="instalmentAmount"
          inputMode="decimal"
          autoComplete="off"
          className="tabular-nums"
          defaultValue={plan?.instalmentAmountMinor != null ? fromMinorUnits(plan.instalmentAmountMinor, plan.currency) : undefined}
          required
        />
      )}
      <div className="grid grid-cols-2 gap-2 sm:flex">
        <Button type="submit" isLoading={isLoading}>
          {plan ? sharedContent.save : paymentPlansContent.save}
        </Button>
        <Button variant={ButtonVariant.Secondary} onClick={onCancel}>
          {paymentPlansContent.cancel}
        </Button>
      </div>
    </form>
  );
}
