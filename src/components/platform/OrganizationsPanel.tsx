"use client";

import { SubmitEvent, useCallback, useEffect, useRef, useState } from "react";
import Button from "@/components/shared/Button";
import FormError from "@/components/shared/FormError";
import FormNotice from "@/components/shared/FormNotice";
import Input from "@/components/shared/Input";
import PageHeader from "@/components/shared/PageHeader";
import Select from "@/components/shared/Select";
import StatusBadge from "@/components/shared/StatusBadge";
import { useHttp } from "@/hooks/useHttp";
import { AUTH_API } from "@/constants/auth";
import { PLATFORM_API } from "@/constants/platform";
import { platformContent } from "@/resources/platform";
import { PlatformOrganizationPage, PlatformOrganizationRow, PublicMarket } from "@/types/user";
import { formText } from "@/utils/auth";
import { formatDateTime } from "@/utils/format";
import { BadgeTone, ButtonVariant, HttpMethod, OrganizationStatus } from "@/utils/enum";

export default function OrganizationsPanel() {
  const list = useHttp();
  const create = useHttp();
  const action = useHttp();
  const [listing, setListing] = useState<PlatformOrganizationPage | null>(null);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const organizations = listing?.organizations ?? [];
  const pages = listing ? Math.max(1, Math.ceil(listing.total / listing.pageSize)) : 1;
  const [markets, setMarkets] = useState<PublicMarket[]>([]);
  const [notice, setNotice] = useState<string | null>(null);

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
    setNotice(null);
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
        setNotice(platformContent.created);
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

  return (
    <>
      <PageHeader title={platformContent.organizationsTitle} description={platformContent.organizationsDescription} />
      <div className="flex flex-col gap-6">
        <form onSubmit={handleCreate} className="flex flex-col gap-4 rounded-xl border border-ce2e8f0 bg-cffffff p-4" noValidate>
          <div>
            <h2 className="font-medium">{platformContent.createTitle}</h2>
            <p className="text-sm text-c64748b">{platformContent.createDescription}</p>
          </div>
          <FormError message={create.error} />
          <FormNotice message={notice} />
          <div className="grid gap-4 sm:grid-cols-2">
            <Input label={platformContent.name} name="name" required />
            <Select
              label={platformContent.country}
              name="country"
              options={markets.map((market) => ({ value: market.country, label: market.name }))}
            />
            <Input label={platformContent.ownerEmail} name="ownerEmail" type="email" required />
            <Input label={platformContent.ownerFirstName} name="ownerFirstName" />
          </div>
          <Button type="submit" isLoading={create.isLoading} className="sm:self-start">
            {platformContent.create}
          </Button>
        </form>

        <section className="flex flex-col gap-3">
          <form onSubmit={handleSearch} role="search" className="flex items-end gap-2">
            <div className="flex-1">
              <Input label={platformContent.search} name="search" type="search" defaultValue={search} />
            </div>
            <Button type="submit" variant={ButtonVariant.Secondary}>
              {platformContent.searchSubmit}
            </Button>
          </form>
          <FormError message={list.error ?? action.error} />
          {organizations.length === 0 ? (
            <p className="text-sm text-c64748b">{search ? platformContent.noMatches(search) : platformContent.empty}</p>
          ) : (
            <ul className="divide-y divide-cf1f5f9 rounded-xl border border-ce2e8f0 bg-cffffff">
              {organizations.map((organization) => {
                const isActive = organization.status === OrganizationStatus.Active;
                return (
                  <li key={organization.id} className="flex flex-col gap-2 p-4 sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0">
                      <p className="font-medium">
                        {organization.name}{" "}
                        <StatusBadge
                          label={isActive ? platformContent.active : platformContent.suspended}
                          tone={isActive ? BadgeTone.Good : BadgeTone.Bad}
                        />
                      </p>
                      <p className="text-sm text-c64748b">
                        {organization.country} · {organization.currency} · {platformContent.users(organization.users)} ·{" "}
                        {formatDateTime(organization.createdAt)}
                      </p>
                    </div>
                    <Button
                      variant={isActive ? ButtonVariant.Danger : ButtonVariant.Secondary}
                      disabled={action.isLoading}
                      onClick={() => setStatus(organization)}
                    >
                      {isActive ? platformContent.suspend : platformContent.reactivate}
                    </Button>
                  </li>
                );
              })}
            </ul>
          )}
          {listing && listing.total > listing.pageSize && (
            <nav aria-label="Organisation pages" className="flex items-center justify-between gap-2 text-sm">
              <Button variant={ButtonVariant.Secondary} disabled={page <= 1 || list.isLoading} onClick={() => setPage(page - 1)}>
                {platformContent.previous}
              </Button>
              <span className="text-c64748b">{platformContent.pageOf(page, pages, listing.total)}</span>
              <Button variant={ButtonVariant.Secondary} disabled={page >= pages || list.isLoading} onClick={() => setPage(page + 1)}>
                {platformContent.next}
              </Button>
            </nav>
          )}
        </section>
      </div>
    </>
  );
}
