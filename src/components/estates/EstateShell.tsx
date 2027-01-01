"use client";

import Link from "@/components/shared/PageLink";
import { usePathname } from "next/navigation";
import { useSelector } from "react-redux";
import Button from "@/components/shared/Button";
import ButtonLink from "@/components/shared/ButtonLink";
import { newImportPage } from "@/constants/import";
import FormError from "@/components/shared/FormError";
import LoadingState from "@/components/shared/LoadingState";
import NavLinks from "@/components/shared/NavLinks";
import StatusBadge from "@/components/shared/StatusBadge";
import AiBadge from "@/components/ai/AiBadge";
import { useEstate } from "@/hooks/useEstate";
import { useHttp } from "@/hooks/useHttp";
import { ROUTES } from "@/constants/auth";
import { GROUP_DAYS_PAGE } from "@/constants/groupDay";
import { estateAboutPage, estateAddPlotsPage, estateAiPage, estateApi, estateEditPage, estateInfoPage, estatePage, estatePageTab, estatePlansPage } from "@/constants/estate";
import { estatePageContent } from "@/resources/estatePage";
import { aiContent } from "@/resources/ai";
import { ESTATE_STATUS_LABELS, estatesContent } from "@/resources/estates";
import { RootState } from "@/store/redux";
import { EstateShellProps } from "@/types/estate";
import { placeLine } from "@/utils/format";
import { BadgeTone, ButtonVariant, EstateAiState, EstateStatus, HttpMethod, NavLayout, Role, LoadingShape } from "@/utils/enum";

// Every page under one estate: loads it, shows its name and place, the
// Owner/Admin's Edit and Archive, the estate's tabs, then the tab itself.
export default function EstateShell({ children }: EstateShellProps) {
  const isOwner = useSelector((state: RootState) => state.auth.user?.role) === Role.OwnerAdmin;
  const { id, estate, error, refresh } = useEstate();
  const action = useHttp();
  const pathname = usePathname();
  // A new estate's next step is its plots, not what the AI is missing.
  // The Units tab itself offers "Add many" first; the other tabs lead there.
  const needsPlots = isOwner && estate?.status === EstateStatus.Active && estate.summary?.units.total === 0;

  const setStatus = (archive: boolean) => {
    // Archiving stops a working AI: say so first (spec §15 item 13).
    const aiWorks = estate?.summary?.ai.state === EstateAiState.Active;
    if (archive && !window.confirm(aiWorks ? aiContent.confirmArchive(estate!.name) : estatesContent.confirmArchive)) return;
    action.sendHttpRequest({
      requestConfig: { url: `${estateApi(id)}/${archive ? "archive" : "restore"}`, method: HttpMethod.Patch },
      successRes: refresh,
    });
  };

  if (!estate) {
    return error ? <FormError message={error} /> : <LoadingState message={estatesContent.loading} shape={LoadingShape.Detail} />;
  }

  const archived = estate.status === EstateStatus.Archived;

  return (
    <>
      <Link href={ROUTES.ESTATES} className="mb-3 inline-flex min-h-11 items-center text-c14 font-inter-600 text-c1a5c48 underline underline-offset-4">
        {estatesContent.back}
      </Link>
      <header className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-c24 font-inter-700 tracking-tight wrap-break-word text-c0f172a">{estate.name}</h1>
            {archived && <StatusBadge label={ESTATE_STATUS_LABELS[estate.status]} tone={BadgeTone.Neutral} />}
            {estate.summary && !(needsPlots && pathname === estatePage(id)) && <AiBadge ai={estate.summary.ai} />}
          </div>
          <Link href={`${GROUP_DAYS_PAGE}?estateId=${estate.id}`} className="inline-flex min-h-12 items-center text-c14 font-inter-600 text-c1a5c48 underline underline-offset-4">
            {estatesContent.groupDays}
          </Link>
          {placeLine(estate.location) && <p className="mt-1 text-c16 text-c5b6b80">{placeLine(estate.location)}</p>}
        </div>
        {isOwner && (
          <div className="grid shrink-0 grid-cols-2 gap-2 sm:flex">
            {needsPlots && pathname !== estatePage(id) && (
              <ButtonLink href={estateAddPlotsPage(estate.id)} className="col-span-2">
                {estatesContent.addPlots}
              </ButtonLink>
            )}
            <ButtonLink href={estateEditPage(estate.id)} variant={ButtonVariant.Secondary}>
              {estatesContent.edit}
            </ButtonLink>
            {!archived && (
              <ButtonLink href={newImportPage(estate.id)} variant={ButtonVariant.Secondary}>
                {estatesContent.importRecords}
              </ButtonLink>
            )}
            <Button variant={archived ? ButtonVariant.Secondary : ButtonVariant.Danger} isLoading={action.isLoading} onClick={() => setStatus(!archived)}>
              {archived ? estatesContent.restore : estatesContent.archive}
            </Button>
          </div>
        )}
      </header>
      <nav aria-label={estatesContent.tabsLabel} className="-mx-2 mb-5 border-b border-ce2e8f0 sm:mx-0">
        <NavLinks
          layout={NavLayout.Tabs}
          items={[
            { href: estatePage(estate.id), label: estatesContent.tabUnits, exact: true },
            { href: estatePlansPage(estate.id), label: estatesContent.tabPlans },
            { href: estateInfoPage(estate.id), label: estatesContent.tabInfo },
            { href: estateAiPage(estate.id), label: aiContent.tab },
            { href: estatePageTab(estate.id), label: estatePageContent.tab },
            { href: estateAboutPage(estate.id), label: estatesContent.tabAbout },
          ]}
        />
      </nav>
      <div className="flex flex-col gap-4">
        <FormError message={action.error} />
        {archived && (
          <p role="note" className="rounded-c12 border border-cf3d58a bg-cfff6df px-4 py-3 text-c14 font-inter-500 text-c7a4a04">
            {estatesContent.archivedNotice}
          </p>
        )}
        {children(estate, refresh)}
      </div>
    </>
  );
}
