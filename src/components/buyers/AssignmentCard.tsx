"use client";

import { SubmitEvent } from "react";
import BuyerCard from "@/components/buyers/BuyerCard";
import Button from "@/components/shared/Button";
import FormError from "@/components/shared/FormError";
import Select from "@/components/shared/Select";
import { useHttp } from "@/hooks/useHttp";
import { useTeamOptions } from "@/hooks/useTeamOptions";
import { buyerApi } from "@/constants/buyer";
import { buyersContent } from "@/resources/buyers";
import { AssignmentCardProps, PublicBuyer } from "@/types/buyer";
import { formText } from "@/utils/auth";
import { HttpMethod } from "@/utils/enum";

// Owner/Admin: who works this buyer.
// initialTeam: the web server's team list, for the first render (doc 10 §8).
export default function AssignmentCard({ buyer, onChange, initialTeam }: AssignmentCardProps) {
  const { options } = useTeamOptions(true, initialTeam);
  const { sendHttpRequest, isLoading, error } = useHttp();

  const handleSubmit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const value = formText(new FormData(event.currentTarget), "assignedUserId");
    sendHttpRequest({
      requestConfig: { url: `${buyerApi(buyer.id)}/assignment`, method: HttpMethod.Patch, body: { assignedUserId: value || null } },
      successRes: (res) => onChange(res.data.data.buyer as PublicBuyer),
    });
  };

  return (
    <BuyerCard id="buyer-assignment" title={buyersContent.assignmentTitle}>
      {options && (
        <form key={buyer.assignedUser?.id ?? "none"} onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
          <FormError message={error} />
          <Select
            label={buyersContent.assignTo}
            name="assignedUserId"
            defaultValue={buyer.assignedUser?.id ?? ""}
            options={[{ value: "", label: buyersContent.nobody }, ...options]}
          />
          <Button type="submit" isLoading={isLoading} className="sm:self-start">
            {buyersContent.assign}
          </Button>
        </form>
      )}
    </BuyerCard>
  );
}
