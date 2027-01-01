"use client";

import { SubmitEvent, useEffect, useState } from "react";
import Button from "@/components/shared/Button";
import ChoiceButtons from "@/components/shared/ChoiceButtons";
import FormError from "@/components/shared/FormError";
import Input from "@/components/shared/Input";
import MoreFields from "@/components/shared/MoreFields";
import Select from "@/components/shared/Select";
import { useHttp } from "@/hooks/useHttp";
import { ESTATE_API, paymentPlanApi } from "@/constants/estate";
import { setupContent } from "@/resources/setup";
import { sharedContent } from "@/resources/shared";
import { DEPOSIT_TYPE_LABELS, INSTALMENT_RULE_LABELS, paymentPlansContent, suggestedPlanName } from "@/resources/paymentPlans";
import { KeptPlan, PaymentPlanFormProps } from "@/types/paymentPlan";
import { cn } from "@/lib/utils";
import { formText } from "@/utils/auth";
import { fromBasisPoints, fromMinorUnits, toBasisPoints, toMinorUnits } from "@/utils/money";
import { planExample } from "@/utils/planExample";
import { ButtonVariant, DepositType, HttpMethod, InstalmentAmountRule, PlanFrequency, PlanShape } from "@/utils/enum";
import { placeholders } from "@/resources/placeholders";

const DEPOSIT_TYPES = Object.values(DepositType).map((type) => ({ value: type, label: DEPOSIT_TYPE_LABELS[type] }));
const RULES = Object.values(InstalmentAmountRule).map((rule) => ({ value: rule, label: INSTALMENT_RULE_LABELS[rule] }));

// Add a payment plan, or edit one (when `plan` is given). Only the amount
// for the chosen deposit type and monthly rule is shown and sent. A new plan
// starts from one of two ready choices and names itself (doc 19 §A2).
export default function PaymentPlanForm({ estateId, market, plan, onSaved, onCancel, setup, examplePriceMinor }: PaymentPlanFormProps) {
  const { sendHttpRequest, isLoading, error } = useHttp();
  const [formError, setFormError] = useState<string | null>(null);
  const kept = setup?.kept;
  const [depositType, setDepositType] = useState(plan?.depositType ?? kept?.depositType ?? DepositType.Percent);
  const [rule, setRule] = useState(plan?.instalmentAmountRule ?? kept?.rule ?? InstalmentAmountRule.EqualSplit);
  const [shape, setShape] = useState(kept?.shape ?? PlanShape.Instalments);
  const [deposit, setDeposit] = useState(() => {
    if (!plan) return kept?.deposit ?? "";
    return plan.depositType === DepositType.Percent ? fromBasisPoints(plan.depositBasisPoints ?? 0) : fromMinorUnits(plan.depositMinor ?? 0, plan.currency);
  });
  const [months, setMonths] = useState(plan ? String(plan.instalmentCount) : (kept?.months ?? "12"));
  // null: nobody typed a name yet, so it follows the figures.
  const [typedName, setTypedName] = useState<string | null>(plan?.name ?? kept?.name ?? null);
  const [monthly, setMonthly] = useState(plan?.instalmentAmountMinor != null ? fromMinorUnits(plan.instalmentAmountMinor, plan.currency) : (kept?.monthly ?? ""));
  const currency = market.currency;
  const outright = !plan && shape === PlanShape.Outright;
  const name = typedName ?? suggestedPlanName(shape, depositType, deposit, months);

  const handleSubmit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const percent = outright || depositType === DepositType.Percent;
    const depositText = outright ? "100" : formText(form, "deposit");
    const deposit = percent ? toBasisPoints(depositText) : toMinorUnits(depositText, currency);
    const countText = outright ? "0" : formText(form, "instalmentCount");
    const instalmentCount = /^\d+$/.test(countText) ? Number(countText) : null;
    const fixedMonthly = !outright && rule === InstalmentAmountRule.FixedAmount;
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
      depositType: percent ? DepositType.Percent : DepositType.Fixed,
      ...(percent ? { depositBasisPoints: deposit } : { depositMinor: deposit }),
      instalmentCount,
      instalmentAmountRule: fixedMonthly ? InstalmentAmountRule.FixedAmount : InstalmentAmountRule.EqualSplit,
      ...(fixedMonthly && { instalmentAmountMinor: instalment }),
      frequency: PlanFrequency.Monthly,
    };
    sendHttpRequest({
      requestConfig: plan
        ? { url: paymentPlanApi(plan.id), method: HttpMethod.Patch, body: fields }
        : { url: ESTATE_API.PAYMENT_PLANS, method: HttpMethod.Post, body: { estateId, ...fields } },
      successRes: () => (setup ? setup.onSaved() : onSaved?.()),
      errorRes: (res) => {
        if (res.status === 409) setup?.onUnsure();
      },
      onTimeout: setup?.onUnsure,
    });
  };

  // What was typed, kept on this phone until the step is saved.
  const words = JSON.stringify({ shape, depositType, deposit, months, rule, monthly, name: typedName } satisfies KeptPlan);
  const [startWords] = useState(words);
  const onKeep = setup?.onKeep;
  useEffect(() => {
    if (words !== startWords) onKeep?.(JSON.parse(words) as KeptPlan);
  }, [words, startWords, onKeep]);

  const example = setup && !outright && examplePriceMinor ? planExample(examplePriceMinor, { depositType, deposit, months, rule, monthly }, currency, market.locale) : null;

  const title = plan ? paymentPlansContent.editTitle(plan.name) : paymentPlansContent.addTitle;
  const nameField = (
    <Input label={paymentPlansContent.name} placeholder={placeholders.planName} name="name" value={name} onChange={(event) => setTypedName(event.target.value)} required maxLength={80} autoComplete="off" />
  );
  const depositTypeField = (
    <Select
      label={paymentPlansContent.depositType}
      name="depositType"
      value={depositType}
      onChange={(event) => {
        setDepositType(event.target.value as DepositType);
        // A percentage isn't an amount: start the figure afresh.
        setDeposit("");
      }}
      options={DEPOSIT_TYPES}
    />
  );
  const depositField = (
    <Input
      label={depositType === DepositType.Percent ? paymentPlansContent.depositPercent : paymentPlansContent.depositAmount(currency)}
      placeholder={depositType === DepositType.Percent ? placeholders.depositPercent : placeholders.deposit}
      name="deposit"
      inputMode="decimal"
      autoComplete="off"
      className="tabular-nums"
      value={deposit}
      onChange={(event) => setDeposit(event.target.value)}
      required
    />
  );
  const monthsField = (
    <Input
      label={paymentPlansContent.instalmentCount}
      placeholder={placeholders.instalmentCount}
      name="instalmentCount"
      type="number"
      inputMode="numeric"
      min="0"
      max="240"
      step="1"
      className="tabular-nums"
      value={months}
      onChange={(event) => setMonths(event.target.value)}
      hint={plan ? paymentPlansContent.instalmentCountHint : undefined}
      required
    />
  );
  const ruleField = <Select label={paymentPlansContent.instalmentRule} name="instalmentAmountRule" value={rule} onChange={(event) => setRule(event.target.value as InstalmentAmountRule)} options={RULES} />;
  const monthlyAmountField = rule === InstalmentAmountRule.FixedAmount && (
    <Input
      label={paymentPlansContent.instalmentAmount(currency)}
      placeholder={placeholders.instalment}
      name="instalmentAmount"
      inputMode="decimal"
      autoComplete="off"
      className="tabular-nums"
      value={monthly}
      onChange={(event) => setMonthly(event.target.value)}
      required
    />
  );

  return (
    <form onSubmit={handleSubmit} aria-label={title} className="flex flex-col gap-5 rounded-c12 border border-c1a5c48 bg-cffffff p-4 shadow-card sm:p-6" noValidate>
      {!setup && <h3 className="text-c18 font-inter-700 text-c0f172a">{title}</h3>}
      <FormError message={formError ?? error} />
      {plan ? (
        <>
          {nameField}
          <div className="grid gap-5 sm:grid-cols-2">
            {depositTypeField}
            {depositField}
          </div>
          <div className="grid gap-5 sm:grid-cols-2">
            {monthsField}
            {ruleField}
          </div>
          {monthlyAmountField}
        </>
      ) : (
        <>
          <ChoiceButtons
            label={paymentPlansContent.shape}
            name="plan-shape"
            value={shape}
            options={[
              { value: PlanShape.Instalments, label: paymentPlansContent.shapeInstalments },
              { value: PlanShape.Outright, label: paymentPlansContent.shapeOutright },
            ]}
            onChange={setShape}
          />
          {!outright && (
            <>
              <div className="grid grid-cols-2 items-end gap-3 sm:gap-5">
                {depositField}
                {monthsField}
              </div>
              <MoreFields label={paymentPlansContent.more}>
                <div className="grid gap-5 sm:grid-cols-2">
                  {depositTypeField}
                  {ruleField}
                </div>
                {monthlyAmountField}
              </MoreFields>
            </>
          )}
          {example && (
            <p role="status" className="rounded-c12 bg-ce6f0ec px-4 py-3 text-c14 font-inter-600 tabular-nums text-c0f172a">
              {example}
            </p>
          )}
          {nameField}
        </>
      )}
      <div className={cn("grid gap-2 sm:flex", onCancel && "grid-cols-2")}>
        <Button type="submit" isLoading={isLoading}>
          {setup ? setupContent.finish : plan ? sharedContent.save : paymentPlansContent.save}
        </Button>
        {onCancel && (
          <Button variant={ButtonVariant.Secondary} onClick={onCancel}>
            {paymentPlansContent.cancel}
          </Button>
        )}
      </div>
    </form>
  );
}
