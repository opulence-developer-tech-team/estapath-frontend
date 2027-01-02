"use client";

import { SubmitEvent, useCallback, useEffect, useRef, useState } from "react";
import FirstHourSheet from "@/components/platform/FirstHourSheet";
import Button from "@/components/shared/Button";
import EmptyState from "@/components/shared/EmptyState";
import FormError from "@/components/shared/FormError";
import LoadingState from "@/components/shared/LoadingState";
import Input from "@/components/shared/Input";
import PageHeader from "@/components/shared/PageHeader";
import Select from "@/components/shared/Select";
import StatusBadge from "@/components/shared/StatusBadge";
import { useSelector } from "react-redux";
import { RootState } from "@/store/redux";
import { useHttp } from "@/hooks/useHttp";
import { AUTH_API } from "@/constants/auth";
import { PLATFORM_API } from "@/constants/platform";
import { platformContent } from "@/resources/platform";
import { PlatformOrganizationPage, PlatformOrganizationRow, PublicMarket } from "@/types/user";
import { formText } from "@/utils/auth";
import { formatUsd } from "@/resources/ai";
import { formatDateTime } from "@/utils/format";
import { BadgeTone, ButtonVariant, HttpMethod, OrganizationStatus, PlatformAdminRole } from "@/utils/enum";
import { placeholders } from "@/resources/placeholders";
import { useSnackbar } from "@/components/shell/SnackbarProvider";

// Desktop columns: company, market, users, created, AI spend, status, actions.
// The status and button columns have a fixed width, so the headings stand over
// their columns and a long company name can't push one into the next. Below
// 1024 px each company is a card.
const ROW_GRID = "lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,0.7fr)_minmax(0,1.3fr)_minmax(0,1.3fr)_7rem_18rem]";
const ROW_GRID_LOOK_ONLY = "lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,0.7fr)_minmax(0,1.3fr)_minmax(0,1.3fr)_7rem]";

export default function OrganizationsPanel() {
  // Support staff look, they don't change (the API refuses them too).
  const canChange = useSelector((state: RootState) => state.platform.admin?.role) === PlatformAdminRole.SuperAdmin;
  const list = useHttp();
  const create = useHttp();
  const action = useHttp();
  const [listing, setListing] = useState<PlatformOrganizationPage | null>(null);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const organizations = listing?.organizations ?? [];
  const pages = listing ? Math.max(1, Math.ceil(listing.total / listing.pageSize)) : 1;
  const [timed, setTimed] = useState<PlatformOrganizationRow | null>(null);
  const [markets, setMarkets] = useState<PublicMarket[]>([]);
  // UI-M: a success is a snackbar, not a notice in the page.
  const snackbar = useSnackbar();

  const { sendHttpRequest: load } = list;
  // Newest first, a page at a time; the search matches any part of the name.
  // Only the latest request's answer is shown: on a slow network an earlier
  // list (say, before a search) can arrive after a later one.
  const latestRequest = useRef(0);
  const refresh = useCallback(() => {
    const request = ++latestRequest.current;
    load({
      requestConfig: { url: PLATFORM_API.ORGANIZATIONS, method: HttpMethod.Get, params: { page, ...(search && { search }) } },
      successRes: (res) => {
        if (request === latestRequest.current) setListing(res.data.data as PlatformOrganizationPage);
      },
    });
  }, [load, page, search]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  useEffect(() => {
    load({
      requestConfig: { url: AUTH_API.MARKETS, method: HttpMethod.Get },
      successRes: (res) => setMarkets(res.data.data.markets as PublicMarket[]),
    });
  }, [load]);

  const handleSearch = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSearch(formText(new FormData(event.currentTarget), "search"));
    setPage(1);
  };

  const handleCreate = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    create.sendHttpRequest({
      requestConfig: {
        url: PLATFORM_API.ORGANIZATIONS,
        method: HttpMethod.Post,
        body: {
          name: formText(form, "name"),
          country: formText(form, "country"),
          ownerEmail: formText(form, "ownerEmail"),
          ownerFirstName: formText(form, "ownerFirstName"),
        },
      },
      successRes: () => {
        snackbar.show({ message: platformContent.created });
        formElement.reset();
        refresh();
      },
    });
  };

  const setStatus = (organization: PlatformOrganizationRow) => {
    const suspend = organization.status === OrganizationStatus.Active;
    const reason = suspend ? window.prompt(platformContent.suspendReason) : null;
    if (suspend && !reason) return;
    action.sendHttpRequest({
      requestConfig: {
        url: `${PLATFORM_API.ORGANIZATIONS}/${organization.id}/${suspend ? "suspend" : "reactivate"}`,
        method: HttpMethod.Patch,
        body: suspend ? { reason } : undefined,
      },
      successRes: refresh,
    });
  };

  // The organisation's monthly Estapath AI allowance (Pilot: USD 25 unless
  // changed here). The API checks the range again.
  const setAllowance = (organization: PlatformOrganizationRow) => {
    const answer = window.prompt(platformContent.allowancePrompt(organization.name, formatUsd(organization.ai.allowanceMicroUsd)));
    if (answer === null) return;
    const amount = answer.trim().replace(/^usd\s*/i, "");
    if (!/^\d{1,5}(\.\d{1,2})?$/.test(amount) || Number(amount) > 10_000) return window.alert(platformContent.badAllowance);
    action.sendHttpRequest({
      requestConfig: { url: `${PLATFORM_API.ORGANIZATIONS}/${organization.id}/ai-allowance`, method: HttpMethod.Patch, body: { monthlyAllowanceUsd: Number(amount) } },
      successRes: (res) => {
        snackbar.show({ message: res.data.description as string });
        refresh();
      },
    });
  };

  const rowGrid = canChange ? ROW_GRID : ROW_GRID_LOOK_ONLY;
  return (
    <>
      <PageHeader title={platformContent.organizationsTitle} description={platformContent.organizationsDescription} />
      <div className="flex flex-col gap-8">
        <section aria-labelledby="organisations-list" className="flex flex-col gap-3">
          <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
            <h2 id="organisations-list" className="text-c18 font-inter-700 text-c0f172a">
              {platformContent.listTitle}{" "}
              {listing && <span className="font-inter-500 text-c5b6b80 tabular-nums">({listing.total})</span>}
            </h2>
            <form onSubmit={handleSearch} role="search" className="flex items-end gap-2 md:w-md">
              <div className="flex-1">
                <Input label={platformContent.search} placeholder={placeholders.companySearch} name="search" type="search" defaultValue={search} />
              </div>
              <Button type="submit" variant={ButtonVariant.Secondary}>
                {platformContent.searchSubmit}
              </Button>
            </form>
          </div>
          <FormError message={list.error ?? action.error} />
          {!listing && list.isLoading ? (
            <LoadingState message={platformContent.loading} />
          ) : organizations.length === 0 ? (
            <EmptyState message={search ? platformContent.noMatches(search) : platformContent.empty} />
          ) : (
            <div className="overflow-hidden rounded-c12 border border-ce2e8f0 bg-cffffff shadow-card">
              <div aria-hidden className={`hidden gap-4 border-b border-cf1f5f9 bg-cf8fafc px-5 py-3 text-c12 font-inter-600 tracking-wide text-c5b6b80 uppercase lg:grid ${rowGrid}`}>
                <span>{platformContent.columns.company}</span>
                <span>{platformContent.columns.market}</span>
                <span className="text-right">{platformContent.columns.users}</span>
                <span>{platformContent.columns.created}</span>
                <span>{platformContent.columns.ai}</span>
                <span>{platformContent.columns.status}</span>
                {canChange && <span />}
              </div>
              <ul className="divide-y divide-cf1f5f9">
                {organizations.map((organization) => {
                  const isActive = organization.status === OrganizationStatus.Active;
                  return (
                    <li key={organization.id} className={`flex flex-col gap-3 p-4 lg:grid lg:items-center lg:gap-4 lg:px-5 ${rowGrid}`}>
                      <div className="flex min-w-0 items-start justify-between gap-3 lg:block">
                        <div className="min-w-0">
                          <p className="text-c16 font-inter-600 wrap-break-word text-c0f172a">{organization.name}</p>
                          {organization.hasFirstHour && (
                            <button type="button" onClick={() => setTimed(organization)} className="-ml-2 min-h-12 rounded-c12 px-2 text-c14 font-inter-600 text-c0f172a underline underline-offset-4 hover:bg-cf1f5f9">
                              {platformContent.firstHour} <span className="sr-only">{platformContent.ofCompany(organization.name)}</span>
                            </button>
                          )}
                        </div>
                        <span className="lg:hidden">
                          <StatusBadge label={isActive ? platformContent.active : platformContent.suspended} tone={isActive ? BadgeTone.Good : BadgeTone.Bad} />
                        </span>
                      </div>
                      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-c14 lg:contents">
                        <dt className="text-c5b6b80 lg:hidden">{platformContent.columns.market}</dt>
                        <dd className="text-right text-c334155 lg:text-left">
                          {organization.country} · {organization.currency}
                        </dd>
                        <dt className="text-c5b6b80 lg:hidden">{platformContent.columns.users}</dt>
                        <dd className="text-right text-c334155">
                          <data value={organization.users}>{platformContent.users(organization.users)}</data>
                        </dd>
                        <dt className="text-c5b6b80 lg:hidden">{platformContent.columns.created}</dt>
                        <dd className="text-right text-c334155 lg:text-left">
                          <time dateTime={organization.createdAt}>{formatDateTime(organization.createdAt)}</time>
                        </dd>
                        <dt className="text-c5b6b80 lg:hidden">{platformContent.columns.ai}</dt>
                        <dd className="text-right text-c334155 tabular-nums lg:text-left">
                          {platformContent.aiSpend(formatUsd(organization.ai.spentMicroUsd), formatUsd(organization.ai.allowanceMicroUsd))}
                        </dd>
                      </dl>
                      <span className="hidden lg:block">
                        <StatusBadge label={isActive ? platformContent.active : platformContent.suspended} tone={isActive ? BadgeTone.Good : BadgeTone.Bad} />
                      </span>
                      {canChange && (
                      <div className="grid grid-cols-2 gap-2 lg:flex lg:justify-self-end">
                        <Button variant={ButtonVariant.Secondary} disabled={action.isLoading} className="h-11" onClick={() => setAllowance(organization)}>
                          {platformContent.changeAllowance}
                        </Button>
                        <Button variant={isActive ? ButtonVariant.Danger : ButtonVariant.Secondary} disabled={action.isLoading} className="h-11" onClick={() => setStatus(organization)}>
                          {isActive ? platformContent.suspend : platformContent.reactivate}
                        </Button>
                      </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
          {listing && listing.total > listing.pageSize && (
            <nav aria-label="Organisation pages" className="flex items-center justify-between gap-2 text-c14">
              <Button variant={ButtonVariant.Secondary} disabled={page <= 1 || list.isLoading} onClick={() => setPage(page - 1)}>
                {platformContent.previous}
              </Button>
              <span className="text-c5b6b80 tabular-nums">{platformContent.pageOf(page, pages, listing.total)}</span>
              <Button variant={ButtonVariant.Secondary} disabled={page >= pages || list.isLoading} onClick={() => setPage(page + 1)}>
                {platformContent.next}
              </Button>
            </nav>
          )}
        </section>

        {timed && <FirstHourSheet organization={timed} onClose={() => setTimed(null)} />}

        {canChange && (
        <form onSubmit={handleCreate} className="flex flex-col gap-5 rounded-c12 border border-ce2e8f0 bg-cffffff p-4 shadow-card sm:p-6" noValidate>
          <div>
            <h2 className="text-c18 font-inter-700 text-c0f172a">{platformContent.createTitle}</h2>
            <p className="mt-1 text-c14 text-c5b6b80">{platformContent.createDescription}</p>
          </div>
          <FormError message={create.error} />
          <div className="grid gap-5 sm:grid-cols-2">
            <Input label={platformContent.name} placeholder={placeholders.companyName} name="name" required />
            <Select
              label={platformContent.country}
              name="country"
              options={markets.map((market) => ({ value: market.country, label: market.name }))}
            />
            <Input label={platformContent.ownerEmail} placeholder={placeholders.email} name="ownerEmail" type="email" required />
            <Input label={platformContent.ownerFirstName} placeholder={placeholders.firstName} name="ownerFirstName" />
          </div>
          <Button type="submit" isLoading={create.isLoading} className="sm:self-start">
            {platformContent.create}
          </Button>
        </form>
        )}
      </div>
    </>
  );
}
