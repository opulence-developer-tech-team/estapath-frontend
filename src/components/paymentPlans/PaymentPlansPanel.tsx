"use client";

import { useCallback, useEffect, useState } from "react";
import { useSelector } from "react-redux";
import Button from "@/components/shared/Button";
import EmptyState from "@/components/shared/EmptyState";
import FormError from "@/components/shared/FormError";
import LoadingState from "@/components/shared/LoadingState";
import PaymentPlanCard from "@/components/paymentPlans/PaymentPlanCard";
import PaymentPlanForm from "@/components/paymentPlans/PaymentPlanForm";
import { useHttp } from "@/hooks/useHttp";
import { useMarket } from "@/hooks/useMarket";
import { useAiImpact } from "@/hooks/useAiImpact";
import { aiContent } from "@/resources/ai";
import { ESTATE_API, paymentPlanApi } from "@/constants/estate";
import { paymentPlansContent } from "@/resources/paymentPlans";
import { RootState } from "@/store/redux";
import { PaymentPlansPanelProps, PublicPaymentPlan } from "@/types/paymentPlan";
import { AiImpactChange, EstateStatus, HttpMethod, Role } from "@/utils/enum";

// The estate's payment plans, offered ones first. Owner/Admins add, edit,
// stop offering and remove them while the estate is active.
export default function PaymentPlansPanel({ estate, onChange }: PaymentPlansPanelProps) {
  const isOwner = useSelector((state: RootState) => state.auth.user?.role) === Role.OwnerAdmin;
  const canChange = isOwner && estate.status === EstateStatus.Active;
  const { market } = useMarket();
  const { sendHttpRequest: loadPlans, error: loadError } = useHttp();
  const action = useHttp();
  const { impactOf } = useAiImpact();

  // Warn before a change that would leave Estapath AI without a plan to quote.
  const aiStillOk = async (plan: PublicPaymentPlan, change: AiImpactChange) => {
    const impact = await impactOf(estate.id, { change, targetId: plan.id });
    if (!impact?.wouldDeactivate) return true;
    return window.confirm(aiContent.confirmPlan(plan.name, impact.missingAfter.map((item) => item.label.toLowerCase())));
  };
  const [plans, setPlans] = useState<PublicPaymentPlan[] | null>(null);
  // null: no form; "new": adding; otherwise the id being edited.
  const [editing, setEditing] = useState<string | null>(null);

  const refresh = useCallback(
    () =>
      loadPlans({
        requestConfig: { url: ESTATE_API.PAYMENT_PLANS, method: HttpMethod.Get, params: { estateId: estate.id } },
        successRes: (res) => setPlans(res.data.data.paymentPlans as PublicPaymentPlan[]),
      }),
    [loadPlans, estate.id]
  );

  useEffect(() => {
    refresh();
  }, [refresh]);

  const changed = () => {
    setEditing(null);
    refresh();
    onChange();
  };

  const setActive = async (plan: PublicPaymentPlan, isActive: boolean) => {
    if (!isActive && !(await aiStillOk(plan, AiImpactChange.DeactivatePlan))) return;
    action.sendHttpRequest({ requestConfig: { url: `${paymentPlanApi(plan.id)}/active`, method: HttpMethod.Patch, body: { isActive } }, successRes: changed });
  };

  const remove = async (plan: PublicPaymentPlan) => {
    if (!window.confirm(paymentPlansContent.confirmRemove(plan.name))) return;
    if (!(await aiStillOk(plan, AiImpactChange.DeletePlan))) return;
    action.sendHttpRequest({ requestConfig: { url: paymentPlanApi(plan.id), method: HttpMethod.Delete }, successRes: changed });
  };

  return (
    <section aria-labelledby="estate-plans" className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-3">
        <h2 id="estate-plans" className="text-c18 font-inter-700 text-c0f172a">
          {paymentPlansContent.title}
        </h2>
        {canChange && market && editing !== "new" && (
          <Button className="shrink-0" onClick={() => setEditing("new")}>
            {paymentPlansContent.add}
          </Button>
        )}
      </div>
      {editing === "new" && market && <PaymentPlanForm estateId={estate.id} market={market} onSaved={changed} onCancel={() => setEditing(null)} />}
      <FormError message={loadError ?? action.error} />
      {!plans && !loadError && <LoadingState message={paymentPlansContent.loading} />}
      {plans && plans.length === 0 && editing !== "new" && <EmptyState message={canChange ? paymentPlansContent.emptyOwner : paymentPlansContent.empty} />}
      {plans && plans.length > 0 && (
        <ul aria-label={paymentPlansContent.listLabel} className="grid gap-3 md:grid-cols-2">
          {plans.map((plan) =>
            editing === plan.id && market ? (
              <li key={plan.id} className="md:col-span-2">
                <PaymentPlanForm estateId={estate.id} market={market} plan={plan} onSaved={changed} onCancel={() => setEditing(null)} />
              </li>
            ) : (
              <PaymentPlanCard
                key={plan.id}
                plan={plan}
                locale={market?.locale ?? "en"}
                canChange={canChange}
                busy={action.isLoading}
                onEdit={() => setEditing(plan.id)}
                onActive={(isActive) => setActive(plan, isActive)}
                onRemove={() => remove(plan)}
              />
            )
          )}
        </ul>
      )}
    </section>
  );
}
