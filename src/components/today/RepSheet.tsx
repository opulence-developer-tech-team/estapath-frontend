"use client";

import { useSelector } from "react-redux";
import Button from "@/components/shared/Button";
import FormError from "@/components/shared/FormError";
import { useHttp } from "@/hooks/useHttp";
import { buyerApi } from "@/constants/buyer";
import { todayContent } from "@/resources/today";
import { RootState } from "@/store/redux";
import { RepSheetProps } from "@/types/today";
import { ButtonVariant, HttpMethod } from "@/utils/enum";

// The Owner gives a buyer to someone: one tap on a name saves it.
export default function RepSheet({ row, team, onDone }: RepSheetProps) {
  const user = useSelector((state: RootState) => state.auth.user);
  const { sendHttpRequest, isLoading, error } = useHttp();
  const give = (id: string, name: string) =>
    sendHttpRequest({
      requestConfig: { url: `${buyerApi(row.buyer.id)}/assignment`, method: HttpMethod.Patch, body: { assignedUserId: id } },
      successRes: () => onDone(todayContent.given(row.buyer.name, name)),
    });

  return (
    <div className="flex flex-col gap-2">
      <FormError message={error} />
      {team.people
        .filter((person) => person.active)
        .map((person) => (
          <Button key={person.id} variant={ButtonVariant.Secondary} disabled={isLoading} className="h-auto min-h-12 justify-start py-2 text-left" onClick={() => give(person.id, person.name)}>
            {todayContent.person(person.name, person.buyers)}
          </Button>
        ))}
      {user && (
        <Button variant={ButtonVariant.Secondary} disabled={isLoading} className="justify-start" onClick={() => give(user.id, todayContent.me.toLowerCase())}>
          {todayContent.me}
        </Button>
      )}
    </div>
  );
}
