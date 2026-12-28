"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSelector } from "react-redux";
import Button from "@/components/shared/Button";
import ButtonLink from "@/components/shared/ButtonLink";
import EmptyState from "@/components/shared/EmptyState";
import FormError from "@/components/shared/FormError";
import Icon from "@/components/shared/Icon";
import Input from "@/components/shared/Input";
import LoadingState from "@/components/shared/LoadingState";
import PageHeader from "@/components/shared/PageHeader";
import Select from "@/components/shared/Select";
import StatusBadge from "@/components/shared/StatusBadge";
import { useGroupDay } from "@/hooks/useGroupDay";
import { useHttp } from "@/hooks/useHttp";
import { useHydrated } from "@/hooks/useHydrated";
import { usePhoneExample } from "@/hooks/usePhoneExample";
import { BUYER_API } from "@/constants/buyer";
import { GROUP_DAY_LIMITS, groupDayBuyersApi, groupDayPage } from "@/constants/groupDay";
import { ADD_RESULTS, EARLIER_VISIT_LABELS, groupDaysContent } from "@/resources/groupDays";
import { placeholders } from "@/resources/placeholders";
import { RootState } from "@/store/redux";
import { BuyerPage, BuyerSummary } from "@/types/buyer";
import { AddedBuyer, AddedLine, ChosenBuyer } from "@/types/groupDay";
import { AddResult, ButtonVariant, EarlierVisit, HttpMethod, IconName } from "@/utils/enum";
import { formatInZone } from "@/utils/format";

const SEARCH_DELAY_MS = 300;
const PAGE_SIZE = 20;
const GUESTS = Array.from({ length: GROUP_DAY_LIMITS.guests + 1 }, (_, count) => ({ value: String(count), label: String(count) }));

// /inspections/days/[id]/add: search, tick, "Add 12 buyers" (17 §B2). One
// request adds them, and every buyer gets an answer of their own.
export default function AddBuyers() {
  const { id, data, error: dayError, load } = useGroupDay();
  const locale = useSelector((state: RootState) => state.auth.organization?.locale);
  const phoneExample = usePhoneExample();
  const hydrated = useHydrated();
  const { sendHttpRequest, error } = useHttp();
  const adding = useHttp();
  const [search, setSearch] = useState("");
  const [found, setFound] = useState<BuyerSummary[] | null>(null);
  const [chosen, setChosen] = useState<ChosenBuyer[]>([]);
  const [lines, setLines] = useState<AddedLine[] | null>(null);

  // Only the latest search's answer is shown.
  const latest = useRef(0);
  useEffect(() => {
    const request = ++latest.current;
    const timer = window.setTimeout(
      () =>
        sendHttpRequest({
          requestConfig: { url: BUYER_API.BUYERS, method: HttpMethod.Get, params: { limit: PAGE_SIZE, ...(search.trim() && { search: search.trim() }) } },
          successRes: (res) => request === latest.current && setFound((res.data.data as BuyerPage).buyers),
        }),
      search ? SEARCH_DELAY_MS : 0
    );
    return () => window.clearTimeout(timer);
  }, [sendHttpRequest, search]);

  const here = new Set((data?.buyers ?? []).filter((row) => row.isOnDay).map((row) => row.buyer.id));
  const isFull = chosen.length >= GROUP_DAY_LIMITS.addAtOnce;
  const toggle = (buyer: BuyerSummary) =>
    setChosen((now) => (now.some((one) => one.id === buyer.id) ? now.filter((one) => one.id !== buyer.id) : [...now, { id: buyer.id, name: buyer.name, guests: 0 }]));

  const send = (rows: (ChosenBuyer & { earlierVisit?: EarlierVisit })[]) =>
    adding.sendHttpRequest({
      requestConfig: { url: groupDayBuyersApi(id), method: HttpMethod.Post, body: { buyers: rows.map(({ id: buyerId, guests, earlierVisit }) => ({ buyerId, guests, ...(earlierVisit && { earlierVisit }) })) } },
      successRes: (res) => {
        const answers = new Map((res.data.data.answers as AddedBuyer[]).map((answer) => [answer.buyerId, answer]));
        const answered = rows.map(({ id: buyerId, name, guests }): AddedLine => ({ id: buyerId, name, guests, choice: EarlierVisit.Move, result: answers.get(buyerId)!.result, visitAt: answers.get(buyerId)!.visitAt }));
        // The second time, only those asked about again have a new answer.
        setLines((before) => (before ? before.map((line) => answered.find((one) => one.id === line.id) ?? line) : answered));
        setChosen([]);
        void load();
      },
    });

  const toDay = (
    <Link href={groupDayPage(id)} className="mb-2 inline-flex min-h-12 items-center text-c14 font-inter-600 text-c1a5c48 underline underline-offset-4">
      {groupDaysContent.backToDay}
    </Link>
  );
  const seats = data && <p className="text-c16 font-inter-600 tabular-nums text-c0f172a">{groupDaysContent.seats(data.day.seatsTaken, data.day.seats)}</p>;

  if (lines) {
    const asking = lines.filter((line) => line.result === AddResult.HasVisit);
    const added = lines.filter((line) => line.result === AddResult.Added || line.result === AddResult.Moved).length;
    return (
      <div data-ui-m>
        {toDay}
        <PageHeader title={groupDaysContent.results} description={groupDaysContent.resultsSummary(added, lines.length)} />
        <div className="flex max-w-2xl flex-col gap-4">
          {seats}
          <FormError message={adding.error} />
          <ul aria-label={groupDaysContent.results} className="divide-y divide-cf1f5f9 overflow-hidden rounded-c12 border border-ce2e8f0 bg-cffffff shadow-card">
            {lines.map((line) => (
              <li key={line.id} className="flex flex-col gap-2 px-4 py-3">
                <span className="text-c16 font-inter-700 wrap-break-word text-c0f172a">{line.name}</span>
                <span>
                  <StatusBadge label={ADD_RESULTS[line.result].label} tone={ADD_RESULTS[line.result].tone} />
                </span>
                {line.result === AddResult.NoSeat && <span className="text-c14 text-c5b6b80">{groupDaysContent.noSeatHint}</span>}
                {line.result === AddResult.HasVisit && line.visitAt && (
                  <>
                    <span className="text-c14 text-c334155">{groupDaysContent.visitOn(formatInZone(line.visitAt, data?.day.timezone, locale))}</span>
                    <Select
                      label={groupDaysContent.chooseVisit(line.name)}
                      value={line.choice}
                      onChange={(event) => setLines(lines.map((one) => (one.id === line.id ? { ...one, choice: event.target.value as EarlierVisit } : one)))}
                      options={Object.values(EarlierVisit).map((value) => ({ value, label: EARLIER_VISIT_LABELS[value] }))}
                    />
                  </>
                )}
              </li>
            ))}
          </ul>
          <div className="flex flex-col gap-3 sm:flex-row">
            {asking.length > 0 && (
              <Button isLoading={adding.isLoading} onClick={() => send(asking.map((line) => ({ ...line, earlierVisit: line.choice })))}>
                {groupDaysContent.addThese(asking.length)}
              </Button>
            )}
            <ButtonLink href={groupDayPage(id)} variant={asking.length ? ButtonVariant.Secondary : ButtonVariant.Primary}>
              {groupDaysContent.backToDay}
            </ButtonLink>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div data-ui-m>
      {toDay}
      <PageHeader title={groupDaysContent.addTitle} description={groupDaysContent.addDescription} />
      <div className="flex max-w-2xl flex-col gap-4">
        <FormError message={dayError ?? error} />
        {seats}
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
        {!found && !error && <LoadingState message={groupDaysContent.buyersLoading} />}
        {found?.length === 0 && <EmptyState message={groupDaysContent.noBuyersFound} />}
        {found && found.length > 0 && (
          <ul aria-label={groupDaysContent.found} className="divide-y divide-cf1f5f9 overflow-hidden rounded-c12 border border-ce2e8f0 bg-cffffff shadow-card">
            {found.map((buyer) => {
              const isChosen = chosen.some((one) => one.id === buyer.id);
              return (
                <li key={buyer.id}>
                  <label className="flex min-h-14 items-center gap-3 px-4 py-2 has-disabled:opacity-60">
                    <input type="checkbox" className="size-6 shrink-0 accent-c1a5c48" checked={isChosen || here.has(buyer.id)} disabled={!hydrated || here.has(buyer.id) || (isFull && !isChosen)} onChange={() => toggle(buyer)} />
                    <span className="flex min-w-0 flex-col">
                      <span className="text-c16 font-inter-600 wrap-break-word text-c0f172a">{buyer.name}</span>
                      <span className="text-c14 tabular-nums text-c5b6b80">
                        {here.has(buyer.id) ? ADD_RESULTS[AddResult.AlreadyOn].label : [buyer.phoneE164, buyer.optedOut && groupDaysContent.optedOut].filter(Boolean).join(" · ")}
                      </span>
                    </span>
                  </label>
                </li>
              );
            })}
          </ul>
        )}
        {found?.length === PAGE_SIZE && <p className="text-c14 text-c5b6b80">{groupDaysContent.more}</p>}
        {chosen.length > 0 && (
          <section aria-label={groupDaysContent.chosen(chosen.length)} className="flex flex-col gap-3 rounded-c12 border border-ce2e8f0 bg-cffffff p-4 shadow-card sm:p-6">
            <h2 className="text-c18 font-inter-700 text-c0f172a">{groupDaysContent.chosen(chosen.length)}</h2>
            {isFull && <p className="text-c14 text-c334155">{groupDaysContent.atMost(GROUP_DAY_LIMITS.addAtOnce)}</p>}
            <ul className="flex flex-col divide-y divide-cf1f5f9">
              {chosen.map((buyer) => (
                <li key={buyer.id} className="flex flex-col gap-2 py-3 first:pt-0">
                  <span className="flex items-center justify-between gap-3">
                    <span className="min-w-0 text-c16 font-inter-600 wrap-break-word text-c0f172a">{buyer.name}</span>
                    <button
                      type="button"
                      aria-label={groupDaysContent.remove(buyer.name)}
                      onClick={() => setChosen(chosen.filter((one) => one.id !== buyer.id))}
                      className="grid size-12 shrink-0 place-items-center rounded-full text-c334155 hover:bg-cf1f5f9"
                    >
                      <Icon name={IconName.Cross} className="size-5" />
                    </button>
                  </span>
                  <Select label={groupDaysContent.guests} value={String(buyer.guests)} options={GUESTS} onChange={(event) => setChosen(chosen.map((one) => (one.id === buyer.id ? { ...one, guests: Number(event.target.value) } : one)))} />
                </li>
              ))}
            </ul>
            <FormError message={adding.error} />
            <Button isLoading={adding.isLoading} onClick={() => send(chosen)}>
              {groupDaysContent.add(chosen.length)}
            </Button>
          </section>
        )}
      </div>
    </div>
  );
}
