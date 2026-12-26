"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useSelector } from "react-redux";
import BuyerListHeader from "@/components/buyers/BuyerListHeader";
import BuyerRow from "@/components/buyers/BuyerRow";
import ExportBuyersButton from "@/components/buyers/ExportBuyersButton";
import Button from "@/components/shared/Button";
import ButtonLink from "@/components/shared/ButtonLink";
import EmptyState from "@/components/shared/EmptyState";
import FormError from "@/components/shared/FormError";
import Input from "@/components/shared/Input";
import Fab from "@/components/shell/Fab";
import { BuyerListSkeleton } from "@/components/shell/PageSkeletons";
import PageHeader from "@/components/shared/PageHeader";
import { useHttp } from "@/hooks/useHttp";
import { useHydrated } from "@/hooks/useHydrated";
import { useClearOnHide, useServerData } from "@/hooks/useServerData";
import { ROUTES } from "@/constants/auth";
import { BUYER_API } from "@/constants/buyer";
import { STAGE_LABELS, STAGE_ORDER, buyersContent } from "@/resources/buyers";
import { RootState } from "@/store/redux";
import { BuyerPage, BuyerSummary, BuyersPanelProps, StageCounts } from "@/types/buyer";
import { formatDateInZone } from "@/utils/format";
import { firstPageParams } from "@/utils/buyerFilters";
import { cn } from "@/lib/utils";
import { BuyerStage, ButtonVariant, HttpMethod, IconName, Permission, Role } from "@/utils/enum";
import { usePhoneExample } from "@/hooks/usePhoneExample";
import { placeholders } from "@/resources/placeholders";

// How long typing pauses before the search is sent.
const SEARCH_DELAY_MS = 300;

// Buyers, recently changed first: a search by name or number, a chip per
// stage with its count, and compact rows loaded a page at a time, so the
// list stays quick with hundreds of buyers. Sales reps see their own.
// Doc 10 §8: the web server usually read the first page already (`initial`),
// for the first paint only; `pending`: its answer is still on the way.
export default function BuyersPanel({ initialStage, enquiredFrom, who: initialWho, initial, pending }: BuyersPanelProps) {
  const phoneExample = usePhoneExample();
  const user = useSelector((state: RootState) => state.auth.user);
  const role = user?.role;
  const organization = useSelector((state: RootState) => state.auth.organization);
  const isOwner = role === Role.OwnerAdmin;
  const canExport = isOwner || Boolean(user?.permissions.includes(Permission.ExportData));
  const { sendHttpRequest, isLoading, error } = useHttp();
  // Doc 10 §8: the list can be on screen before the scripts run; what needs
  // them (search, chips) is disabled until then, so nothing typed is lost.
  const hydrated = useHydrated();
  const server = useServerData(initial);
  const first = server.first?.[0];
  const [buyers, setBuyers] = useState<BuyerSummary[] | null>(first?.buyers ?? null);
  const [counts, setCounts] = useState<StageCounts | null>(first?.counts ?? null);
  const [nextCursor, setNextCursor] = useState<string | null>(first?.nextCursor ?? null);
  const [stage, setStage] = useState<BuyerStage | "">(initialStage ?? "");
  // From the dashboard's "New this month" card; removable.
  const [since, setSince] = useState(enquiredFrom);
  const [who, setWho] = useState(initialWho);
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  // "Now" for "2 days ago": when the shown page was read (doc 10 §8.11).
  const [loadedAt, setLoadedAt] = useState(server.readAt ?? 0);
  useClearOnHide(() => {
    setBuyers(null);
    setCounts(null);
    setNextCursor(null);
  });
  // Only the latest request's answer is shown: on a slow connection the
  // unfiltered first page can arrive after a search's (P3-S7).
  const latest = useRef(0);

  useEffect(() => {
    const timer = window.setTimeout(() => setQuery(search.trim()), SEARCH_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [search]);

  const load = useCallback(
    (cursor?: string) => {
      const request = ++latest.current;
      return sendHttpRequest({
        requestConfig: {
          url: BUYER_API.BUYERS,
          method: HttpMethod.Get,
          params: { ...firstPageParams({ stage: stage || undefined, since, who }), ...(query && { search: query }), ...(cursor && { cursor }) },
        },
        successRes: (res) => {
          if (request !== latest.current) return;
          const page = res.data.data as BuyerPage;
          setBuyers((current) => (cursor && current ? [...current, ...page.buyers] : page.buyers));
          setCounts(page.counts);
          setNextCursor(page.nextCursor);
          setLoadedAt(Date.now());
        },
      });
    },
    [sendHttpRequest, stage, query, since, who]
  );

  // The server's first page is used once; any other time (a filter, a
  // search, the screen shown again) the browser reads as before.
  useEffect(() => {
    if (pending || server.takeServer()) return;
    load();
    // server is this mount's own; it never changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [load, pending]);

  // Chips for every stage with buyers, and the one chosen.
  const chips = STAGE_ORDER.filter((value) => (counts?.[value] ?? 0) > 0 || value === stage);
  const filtering = Boolean(stage || query || since || who);
  // The file has no "imported" or "whose" filter: not offered with one.
  const showExport = canExport && !who && Boolean(buyers?.length);

  const header = <PageHeader title={buyersContent.title} description={isOwner ? buyersContent.ownerDescription : buyersContent.repDescription} />;
  // The server's answer is on its way: the heading and the skeleton only.
  // React shows a streamed answer a moment after it arrives, so controls
  // here would briefly be on the page twice.
  if (pending) {
    return (
      <div data-ui-m>
        {header}
        <BuyerListSkeleton label={buyersContent.loading} />
      </div>
    );
  }

  // UI-M: Add buyer is the FAB on phones and stays in the header from 640 px.
  return (
    <div data-ui-m>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        {header}
        <div className={cn("mb-6 flex shrink-0 flex-wrap items-start gap-2", !showExport && "max-sm:hidden")}>
          <ButtonLink href={ROUTES.BUYER_NEW} className="hidden sm:inline-flex">
            {buyersContent.add}
          </ButtonLink>
          {showExport && <ExportBuyersButton stage={stage} search={query} enquiredFrom={since} />}
        </div>
      </div>
      <div className="flex flex-col gap-4">
        <Input
          label={buyersContent.search}
          type="search"
          inputMode="search"
          autoComplete="off"
          placeholder={placeholders.buyerSearch(phoneExample)}
          value={search}
          disabled={!hydrated}
          onChange={(event) => setSearch(event.target.value)}
        />
        {counts && (
          // A sideways-scrolling row on phones; wrapped from md up so no stage is hidden.
          // Before the scripts its chips are disabled, so the row itself takes focus to scroll.
          <div role="group" aria-label={buyersContent.filterLabel} tabIndex={hydrated ? undefined : 0} className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1 [scrollbar-width:none] md:flex-wrap md:overflow-visible">
            {(["", ...chips] as (BuyerStage | "")[]).map((value) => (
              <button
                key={value || "all"}
                type="button"
                aria-pressed={stage === value}
                disabled={!hydrated}
                onClick={() => setStage(value)}
                className={cn(
                  "inline-flex h-10 disabled:opacity-60 shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-c14 font-inter-600 transition-colors",
                  stage === value ? "border-c1a5c48 bg-c1a5c48 text-cffffff" : "border-ce2e8f0 bg-cffffff text-c334155 hover:border-c7c8ba1"
                )}
              >
                {value ? STAGE_LABELS[value] : buyersContent.all}
                <span className="tabular-nums">{value ? counts[value] : counts.total}</span>
              </button>
            ))}
          </div>
        )}
        {since && (
          <div>
            <button
              type="button"
              onClick={() => setSince(undefined)}
              disabled={!hydrated}
              aria-label={buyersContent.clearSince}
              className="inline-flex h-10 disabled:opacity-60 items-center gap-2 rounded-full border border-c1a5c48 bg-ce6f0ec px-3.5 text-c14 font-inter-600 text-c1a5c48"
            >
              {buyersContent.since(formatDateInZone(since, organization?.timezone, organization?.locale))}
              <span aria-hidden>×</span>
            </button>
          </div>
        )}
        {who && (
          <div>
            <button
              type="button"
              onClick={() => setWho(undefined)}
              disabled={!hydrated}
              aria-label={buyersContent.clearWho}
              className="inline-flex min-h-10 items-center gap-2 rounded-full border border-c1a5c48 bg-ce6f0ec px-3.5 text-c14 font-inter-600 text-c1a5c48 disabled:opacity-60"
            >
              {who.repId ? buyersContent.whoRep : who.imported ? buyersContent.whoImported : buyersContent.whoNoRep}
              <span aria-hidden>×</span>
            </button>
          </div>
        )}
        <FormError message={error} />
        {!buyers && !error && <BuyerListSkeleton label={buyersContent.loading} />}
        {buyers && buyers.length === 0 && (
          <EmptyState
            message={query ? buyersContent.emptySearch(query) : stage || since || who ? buyersContent.emptyFiltered : isOwner ? buyersContent.empty : buyersContent.emptyRep}
          />
        )}
        {buyers && buyers.length > 0 && (
          <div className="overflow-hidden rounded-c12 border border-ce2e8f0 bg-cffffff shadow-card">
            <BuyerListHeader showAssignee={isOwner} />
            <ul aria-label={buyersContent.listLabel} aria-busy={isLoading} className={cn("divide-y divide-cf1f5f9", filtering && isLoading && "opacity-60")}>
              {buyers.map((buyer) => (
                <BuyerRow key={buyer.id} buyer={buyer} showAssignee={isOwner} locale={organization?.locale} timezone={organization?.timezone} now={loadedAt} />
              ))}
            </ul>
          </div>
        )}
        {nextCursor && (
          <Button variant={ButtonVariant.Secondary} className="self-center" isLoading={isLoading} onClick={() => load(nextCursor)}>
            {buyersContent.more}
          </Button>
        )}
      </div>
      <Fab href={ROUTES.BUYER_NEW} label={buyersContent.add} icon={IconName.UserPlus} />
    </div>
  );
}
