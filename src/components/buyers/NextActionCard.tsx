"use client";

import { SubmitEvent } from "react";
import { useSelector } from "react-redux";
import BuyerCard from "@/components/buyers/BuyerCard";
import Button from "@/components/shared/Button";
import FormError from "@/components/shared/FormError";
import Input from "@/components/shared/Input";
import { useHttp } from "@/hooks/useHttp";
import { buyerApi } from "@/constants/buyer";
import { buyersContent } from "@/resources/buyers";
import { RootState } from "@/store/redux";
import { BuyerCardProps, PublicBuyer } from "@/types/buyer";
import { formText } from "@/utils/auth";
import { fromZonedInput, toZonedInput } from "@/utils/format";
import { ButtonVariant, HttpMethod } from "@/utils/enum";
import { buyerPlaceholders } from "@/resources/placeholdersBuyer";

// What to do next with the buyer and when, in the organisation's time zone.
export default function NextActionCard({ buyer, onChange }: BuyerCardProps) {
  const timezone = useSelector((state: RootState) => state.auth.organization?.timezone) ?? "UTC";
  const { sendHttpRequest, isLoading, error } = useHttp();

  const save = (nextAction: string | null, nextActionAt: string | null) =>
    sendHttpRequest({
      requestConfig: { url: `${buyerApi(buyer.id)}/next-action`, method: HttpMethod.Patch, body: { nextAction, nextActionAt } },
      successRes: (res) => onChange(res.data.data.buyer as PublicBuyer),
    });

  const handleSubmit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const local = formText(form, "nextActionAt");
    save(formText(form, "nextAction"), local ? fromZonedInput(local, timezone) : null);
  };

  return (
    <BuyerCard id="buyer-next-action" title={buyersContent.nextActionTitle}>
      {/* Keyed so the fields show the saved values after each save. */}
      <form key={`${buyer.nextAction}|${buyer.nextActionAt}`} onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
        <FormError message={error} />
        <Input label={buyersContent.nextAction} placeholder={buyerPlaceholders.nextAction} name="nextAction" defaultValue={buyer.nextAction} maxLength={280} autoComplete="off" />
        <Input
          label={buyersContent.nextActionAt}
          name="nextActionAt"
          type="datetime-local"
          defaultValue={buyer.nextActionAt ? toZonedInput(buyer.nextActionAt, timezone) : ""}
        />
        <div className="flex gap-3">
          <Button type="submit" isLoading={isLoading}>
            {buyersContent.saveNextAction}
          </Button>
          {(buyer.nextAction || buyer.nextActionAt) && (
            <Button type="button" variant={ButtonVariant.Secondary} disabled={isLoading} onClick={() => save(null, null)}>
              {buyersContent.clearNextAction}
            </Button>
          )}
        </div>
      </form>
    </BuyerCard>
  );
}
