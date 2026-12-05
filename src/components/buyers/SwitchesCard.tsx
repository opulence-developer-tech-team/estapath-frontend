"use client";

import BuyerCard from "@/components/buyers/BuyerCard";
import FormError from "@/components/shared/FormError";
import { useHttp } from "@/hooks/useHttp";
import { buyerApi } from "@/constants/buyer";
import { buyersContent } from "@/resources/buyers";
import { BuyerCardProps, PublicBuyer } from "@/types/buyer";
import { cn } from "@/lib/utils";
import { BuyerSwitch, HttpMethod } from "@/utils/enum";

// The buyer's two automation switches (spec §4), and nothing else: payment
// reminders can't be on before the buyer's first sale.
export default function SwitchesCard({ buyer, onChange }: BuyerCardProps) {
  const { sendHttpRequest, isLoading, error } = useHttp();

  const toggle = (name: BuyerSwitch) =>
    sendHttpRequest({
      requestConfig: { url: `${buyerApi(buyer.id)}/switches`, method: HttpMethod.Patch, body: { [name]: !buyer[name] } },
      successRes: (res) => onChange(res.data.data.buyer as PublicBuyer),
    });

  const rows = [
    { name: BuyerSwitch.SalesAutomation, label: buyersContent.salesAutomation, hint: buyersContent.salesAutomationHint, disabled: false },
    { name: BuyerSwitch.PaymentReminders, label: buyersContent.paymentReminders, hint: buyersContent.paymentRemindersHint, disabled: !buyer.hasSale },
  ];

  return (
    <BuyerCard id="buyer-switches" title={buyersContent.switchesTitle}>
      <FormError message={error} />
      <ul className="flex flex-col divide-y divide-cf1f5f9">
        {rows.map((row) => {
          const on = buyer[row.name];
          return (
            <li key={row.name} className="flex items-start justify-between gap-4 py-3 first:pt-0 last:pb-0">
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
                onClick={() => toggle(row.name)}
                className={cn(
                  "relative inline-flex h-11 w-[4.5rem] shrink-0 items-center rounded-full border-2 px-1 text-c12 font-inter-700 transition-colors focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ce6f0ec disabled:cursor-not-allowed disabled:opacity-60",
                  on ? "border-c1a5c48 bg-c1a5c48 text-cffffff" : "border-c7c8ba1 bg-cffffff text-c334155"
                )}
              >
                <span aria-hidden className={cn("absolute size-7 rounded-full transition-transform", on ? "translate-x-[1.95rem] bg-cffffff" : "translate-x-0 bg-c7c8ba1")} />
                <span className={cn("w-full", on ? "pr-8 text-left pl-1" : "pl-8 text-right pr-1")}>{on ? buyersContent.on : buyersContent.off}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </BuyerCard>
  );
}
