"use client";

import { SubmitEvent, useEffect, useState } from "react";
import Button from "@/components/shared/Button";
import FormError from "@/components/shared/FormError";
import Input from "@/components/shared/Input";
import Select from "@/components/shared/Select";
import { useHttp } from "@/hooks/useHttp";
import { ESTATE_API } from "@/constants/estate";
import { importActionApi } from "@/constants/import";
import { importsContent } from "@/resources/imports";
import { PublicImport } from "@/types/import";
import { PublicPaymentPlan } from "@/types/paymentPlan";
import { formText } from "@/utils/auth";
import { toBasisPoints } from "@/utils/money";
import { DepositType, HttpMethod, InstalmentAmountRule, PlanChoiceMode } from "@/utils/enum";

// D3: a plan the file names that the estate doesn't have. The reviewer
// picks an estate plan or enters the terms; every row with that plan uses it.
export default function PlanChoices({ batch, onChange }: { batch: PublicImport; onChange: (batch: PublicImport) => void }) {
  const plansHttp = useHttp();
  const [plans, setPlans] = useState<PublicPaymentPlan[]>([]);

  useEffect(() => {
    plansHttp.sendHttpRequest({
      requestConfig: { url: ESTATE_API.PAYMENT_PLANS, method: HttpMethod.Get, params: { estateId: batch.estate.id } },
      successRes: (res) => setPlans((res.data.data.paymentPlans as PublicPaymentPlan[]).filter((plan) => plan.isActive)),
    });
  }, [plansHttp.sendHttpRequest, batch.estate.id]); // eslint-disable-line react-hooks/exhaustive-deps

  if (batch.plansNeeded.length === 0) return null;
  return (
    <section aria-labelledby="plans-needed" className="flex flex-col gap-3 rounded-c12 border border-cf3d58a bg-cfff6df p-4">
      <h3 id="plans-needed" className="text-c16 font-inter-700 text-c0f172a">
        {importsContent.plansNeeded}
      </h3>
      <p className="text-c14 text-c334155">{importsContent.plansNeededHint}</p>
      {batch.plansNeeded.map((plan) => (
        <PlanChoice key={plan.name} batch={batch} name={plan.name} rows={plan.rows} plans={plans} onChange={onChange} />
      ))}
    </section>
  );
}

function PlanChoice({ batch, name, rows, plans, onChange }: { batch: PublicImport; name: string; rows: number; plans: PublicPaymentPlan[]; onChange: (batch: PublicImport) => void }) {
  const save = useHttp();
  // An estate plan when there is one (the plans arrive after the first paint).
  const [chosen, setMode] = useState<PlanChoiceMode | null>(null);
  const mode = chosen ?? (plans.length ? PlanChoiceMode.Existing : PlanChoiceMode.Terms);
  const [problem, setProblem] = useState<string | null>(null);

  const submit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    let body: Record<string, unknown>;
    if (mode === PlanChoiceMode.Existing) {
      const paymentPlanId = formText(form, "paymentPlanId");
      if (!paymentPlanId) return setProblem(importsContent.planChoose);
      body = { name, paymentPlanId };
    } else {
      const depositBasisPoints = toBasisPoints(formText(form, "deposit"));
      const instalmentCount = Number(formText(form, "instalments"));
      if (depositBasisPoints === null || !Number.isInteger(instalmentCount) || instalmentCount < 0) return setProblem(importsContent.plansNeededHint);
      body = { name, terms: { depositType: DepositType.Percent, depositBasisPoints, instalmentCount, instalmentAmountRule: InstalmentAmountRule.EqualSplit } };
    }
    setProblem(null);
    save.sendHttpRequest({
      requestConfig: { url: importActionApi(batch.id, "plans"), method: HttpMethod.Put, body },
      successRes: (res) => onChange(res.data.data.batch as PublicImport),
    });
  };

  return (
    <form onSubmit={submit} aria-label={importsContent.planFromFile(name, rows)} className="flex flex-col gap-3 rounded-c12 border border-ce2e8f0 bg-cffffff p-4" noValidate>
      <p className="text-c14 font-inter-600 text-c0f172a">{importsContent.planFromFile(name, rows)}</p>
      <FormError message={problem ?? save.error} />
      <fieldset className="flex flex-wrap gap-3">
        <legend className="sr-only">{importsContent.planMode}</legend>
        {[PlanChoiceMode.Existing, PlanChoiceMode.Terms].map((value) => (
          <label key={value} className="flex min-h-11 items-center gap-2 text-c14 text-c0f172a">
            <input type="radio" name={`plan-mode-${name}`} checked={mode === value} onChange={() => setMode(value)} disabled={value === PlanChoiceMode.Existing && !plans.length} className="size-4 accent-c1a5c48" />
            {value === PlanChoiceMode.Existing ? importsContent.planExisting : importsContent.planTerms}
          </label>
        ))}
      </fieldset>
      {mode === PlanChoiceMode.Existing ? (
        <Select label={importsContent.planChoose} name="paymentPlanId" options={[{ value: "", label: importsContent.planChoose }, ...plans.map((plan) => ({ value: plan.id, label: plan.name }))]} />
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Input label={importsContent.depositPercent} name="deposit" inputMode="decimal" autoComplete="off" required />
          <Input label={importsContent.instalments} name="instalments" inputMode="numeric" autoComplete="off" defaultValue="0" required />
        </div>
      )}
      <Button type="submit" isLoading={save.isLoading} className="self-start">
        {importsContent.savePlan}
      </Button>
    </form>
  );
}
