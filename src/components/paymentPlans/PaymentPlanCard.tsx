import Button from "@/components/shared/Button";
import StatusBadge from "@/components/shared/StatusBadge";
import { depositText, instalmentText, paymentPlansContent } from "@/resources/paymentPlans";
import { PaymentPlanCardProps } from "@/types/paymentPlan";
import { BadgeTone, ButtonVariant } from "@/utils/enum";

// One payment plan: the deposit, then what follows each month; whether it
// is offered; the Owner/Admin's actions.
export default function PaymentPlanCard({ plan, locale, canChange, busy, onEdit, onActive, onRemove }: PaymentPlanCardProps) {
  return (
    <li className="flex flex-col gap-3 rounded-c12 border border-ce2e8f0 bg-cffffff p-4 shadow-card">
      <div className="flex items-start justify-between gap-3">
        <p className="min-w-0 text-c16 font-inter-700 wrap-break-word text-c0f172a">{plan.name}</p>
        <StatusBadge
          label={plan.isActive ? paymentPlansContent.offered : paymentPlansContent.notOffered}
          tone={plan.isActive ? BadgeTone.Good : BadgeTone.Neutral}
        />
      </div>
      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 border-t border-cf1f5f9 pt-3 text-c14">
        <dt className="text-c5b6b80">{paymentPlansContent.deposit}</dt>
        <dd className="font-inter-600 tabular-nums text-c0f172a">{depositText(plan, locale)}</dd>
        <dt className="text-c5b6b80">{paymentPlansContent.then}</dt>
        <dd className="font-inter-600 tabular-nums text-c0f172a">{instalmentText(plan, locale)}</dd>
      </dl>
      {canChange && (
        <div role="group" aria-label={paymentPlansContent.rowActions(plan.name)} className="grid grid-cols-3 gap-2">
          <Button variant={ButtonVariant.Secondary} disabled={busy} onClick={onEdit}>
            {paymentPlansContent.edit}
          </Button>
          <Button variant={ButtonVariant.Secondary} disabled={busy} onClick={() => onActive(!plan.isActive)}>
            {plan.isActive ? paymentPlansContent.stopOffering : paymentPlansContent.offerAgain}
          </Button>
          <Button variant={ButtonVariant.Danger} disabled={busy} onClick={onRemove}>
            {paymentPlansContent.remove}
          </Button>
        </div>
      )}
    </li>
  );
}
