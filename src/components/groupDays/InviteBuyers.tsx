"use client";

import { useState } from "react";
import Link from "@/components/shared/PageLink";
import DayMessages from "@/components/groupDays/DayMessages";
import Button from "@/components/shared/Button";
import EmptyState from "@/components/shared/EmptyState";
import FormError from "@/components/shared/FormError";
import Input from "@/components/shared/Input";
import LoadingState from "@/components/shared/LoadingState";
import PageHeader from "@/components/shared/PageHeader";
import PhoneText from "@/components/shared/PhoneText";
import { useSnackbar } from "@/components/shell/SnackbarProvider";
import { BUYERS_SHOWN, useBuyerSearch } from "@/hooks/useBuyerSearch";
import { useGroupDay } from "@/hooks/useGroupDay";
import { useHydrated } from "@/hooks/useHydrated";
import { usePhoneExample } from "@/hooks/usePhoneExample";
import { groupDayPage } from "@/constants/groupDay";
import { ADD_RESULTS, groupDaysContent } from "@/resources/groupDays";
import { placeholders } from "@/resources/placeholders";
import { DayPerson } from "@/types/groupDay";
import { ButtonVariant } from "@/utils/enum";
import { AddResult } from "@/utils/paperEnum";

// /inspections/days/[id]/invite: ask buyers one by one, each from the
// person's own phone (17 §B6). Asking books nothing.
export default function InviteBuyers() {
  const { id, data, error: dayError, load } = useGroupDay();
  const { search, setSearch, found, error } = useBuyerSearch();
  const phoneExample = usePhoneExample();
  const hydrated = useHydrated();
  const snackbar = useSnackbar();
  const [person, setPerson] = useState<DayPerson["buyer"] | null>(null);
  const here = new Set((data?.buyers ?? []).filter((row) => row.isOnDay).map((row) => row.buyer.id));
  const asked = new Set((data?.asked ?? []).map((row) => row.buyer.id));

  return (
    <div data-ui-m>
      <Link href={groupDayPage(id)} className="mb-2 inline-flex min-h-12 items-center text-c14 font-inter-600 text-c1a5c48 underline underline-offset-4">
        {groupDaysContent.backToDay}
      </Link>
      <PageHeader title={groupDaysContent.invite} description={groupDaysContent.inviteDescription} />
      <div className="flex max-w-2xl flex-col gap-4">
        <FormError message={dayError ?? error} />
        <Input
          label={groupDaysContent.search}
          type="search"
          inputMode="search"
          autoComplete="off"
          placeholder={placeholders.buyerSearch(phoneExample)}
          value={search}
          disabled={!hydrated}
          onChange={(event) => setSearch(event.target.value)}
        />
        {(!found || !data) && !error && !dayError && <LoadingState message={groupDaysContent.buyersLoading} />}
        {data && found?.length === 0 && <EmptyState message={groupDaysContent.noBuyersFound} />}
        {data && found && found.length > 0 && (
          <ul aria-label={groupDaysContent.found} className="divide-y divide-cf1f5f9 overflow-hidden rounded-c12 border border-ce2e8f0 bg-cffffff shadow-card">
            {found.map((buyer) => {
              const isAsked = asked.has(buyer.id);
              const state = here.has(buyer.id) ? ADD_RESULTS[AddResult.AlreadyOn].label : buyer.optedOut ? groupDaysContent.optedOut : isAsked && groupDaysContent.asked;
              return (
                <li key={buyer.id} className="flex min-h-16 items-center justify-between gap-3 px-4 py-2">
                  <span className="flex min-w-0 flex-col">
                    <span className="text-c16 font-inter-600 wrap-break-word text-c0f172a">{buyer.name}</span>
                    <span className="text-c14 tabular-nums text-c5b6b80">
                      <PhoneText e164={buyer.phoneE164} />
                      {state && ` · ${state}`}
                    </span>
                  </span>
                  {!here.has(buyer.id) && !buyer.optedOut && (
                    <Button variant={ButtonVariant.Secondary} className="shrink-0 px-4" aria-label={isAsked ? groupDaysContent.askAgainFor(buyer.name) : groupDaysContent.inviteFor(buyer.name)} onClick={() => setPerson({ id: buyer.id, name: buyer.name })}>
                      {isAsked ? groupDaysContent.askAgain : groupDaysContent.inviteShort}
                    </Button>
                  )}
                </li>
              );
            })}
          </ul>
        )}
        {found?.length === BUYERS_SHOWN && <p className="text-c14 text-c5b6b80">{groupDaysContent.more}</p>}
      </div>
      {hydrated && (
        <DayMessages
          dayId={id}
          person={person}
          onClose={() => setPerson(null)}
          onChanged={(message) => {
            setPerson(null);
            snackbar.show({ message });
            void load();
          }}
        />
      )}
    </div>
  );
}
