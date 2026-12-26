"use client";

import BuyerCard from "@/components/buyers/BuyerCard";
import PauseReminders from "@/components/buyers/PauseReminders";
import FormError from "@/components/shared/FormError";
import { useHttp } from "@/hooks/useHttp";
import { buyerApi } from "@/constants/buyer";
import { buyersContent } from "@/resources/buyers";
import { BuyerCardProps, PublicBuyer } from "@/types/buyer";
import { useState } from "react";
import { cn } from "@/lib/utils";
import { sharedContent } from "@/resources/shared";
import { BuyerSwitch, HttpMethod } from "@/utils/enum";

// The buyer's two automation switches (spec §4), and nothing else: payment
// reminders can't be on before the buyer's first sale.
export default function SwitchesCard({ buyer, onChange, onPreview }: BuyerCardProps) {
  const { sendHttpRequest, isLoading } = useHttp();
  const [refusal, setRefusal] = useState<string | null>(null);

  // Part B: the switch moves at once; refused, it moves back with the reason.
  const toggle = async (name: BuyerSwitch) => {
    const before = buyer;
    setRefusal(null);
    onPreview?.({ ...buyer, [name]: !buyer[name] });
    const outcome: { updated?: PublicBuyer; refusal?: string } = {};
    await sendHttpRequest({
      requestConfig: { url: `${buyerApi(buyer.id)}/switches`, method: HttpMethod.Patch, body: { [name]: !before[name] } },
      successRes: (res) => {
        outcome.updated = res.data.data.buyer as PublicBuyer;
      },
      errorRes: (res) => {
        outcome.refusal = res.data?.description;
      },
    });
    if (outcome.updated) {
      onChange(outcome.updated);
      return;
    }
    onPreview?.(before);
    setRefusal(buyersContent.switchNotChanged(outcome.refusal ?? sharedContent.networkError));
  };

  const rows = [
    { name: BuyerSwitch.SalesAutomation, label: buyersContent.salesAutomation, hint: buyersContent.salesAutomationHint, disabled: false },
    { name: BuyerSwitch.PaymentReminders, label: buyersContent.paymentReminders, hint: buyersContent.paymentRemindersHint, disabled: !buyer.hasSale },
  ];

  return (
    <BuyerCard id="buyer-switches" title={buyersContent.switchesTitle}>
      <FormError message={refusal} />
      <ul className="flex flex-col divide-y divide-cf1f5f9">
        {rows.map((row) => {
          const on = buyer[row.name];
          return (
            <li key={row.name} className="flex flex-col first:-mt-3 last:-mb-3">
              <div className="flex items-start justify-between gap-4 py-3">
              <span className="flex flex-col gap-1">
                <span id={`switch-${row.name}`} className="text-c16 font-inter-600 text-c0f172a">
                  {row.label}
                </span>
                <span id={`switch-${row.name}-hint`} className="text-c14 text-c5b6b80">
                  {row.hint}
                </span>
              </span>
              <button
                type="button"
                role="switch"
                aria-checked={on}
                aria-labelledby={`switch-${row.name}`}
                aria-describedby={`switch-${row.name}-hint`}
                disabled={row.disabled || isLoading}
                onClick={() => void toggle(row.name)}
                className={cn(
                  "relative inline-flex h-11 w-[4.5rem] shrink-0 items-center rounded-full border-2 px-1 text-c12 font-inter-700 transition-colors focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ce6f0ec disabled:cursor-not-allowed disabled:opacity-60",
                  on ? "border-c1a5c48 bg-c1a5c48 text-cffffff" : "border-c7c8ba1 bg-cffffff text-c334155"
                )}
              >
                <span aria-hidden className={cn("absolute size-7 rounded-full transition-transform", on ? "translate-x-[1.95rem] bg-cffffff" : "translate-x-0 bg-c7c8ba1")} />
                <span className={cn("w-full", on ? "pr-8 text-left pl-1" : "pl-8 text-right pr-1")}>{on ? buyersContent.on : buyersContent.off}</span>
              </button>
              </div>
              {row.name === BuyerSwitch.PaymentReminders && on && <PauseReminders buyer={buyer} onChange={onChange} />}
            </li>
          );
        })}
      </ul>
    </BuyerCard>
  );
}
