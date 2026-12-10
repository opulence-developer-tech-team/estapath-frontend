"use client";

import { useEffect, useMemo, useState } from "react";
import Button from "@/components/shared/Button";
import Select from "@/components/shared/Select";
import { useShareEstates } from "@/hooks/useShareEstates";
import { estatePageContent } from "@/resources/estatePage";
import { useSelector } from "react-redux";
import ButtonLink from "@/components/shared/ButtonLink";
import EmptyState from "@/components/shared/EmptyState";
import EstateCard from "@/components/estates/EstateCard";
import FormError from "@/components/shared/FormError";
import LoadingState from "@/components/shared/LoadingState";
import PageHeader from "@/components/shared/PageHeader";
import { useHttp } from "@/hooks/useHttp";
import { ROUTES } from "@/constants/auth";
import { ESTATE_API } from "@/constants/estate";
import { estatesContent } from "@/resources/estates";
import { RootState } from "@/store/redux";
import { PublicEstate } from "@/types/estate";
import { ButtonVariant, EstateStatus, HttpMethod, Role, IconName } from "@/utils/enum";
import Fab from "@/components/shell/Fab";

// Every estate, active first. Archived ones are behind a toggle.
export default function EstatesPanel() {
  const isOwner = useSelector((state: RootState) => state.auth.user?.role) === Role.OwnerAdmin;
  const { sendHttpRequest, error } = useHttp();
  const [estates, setEstates] = useState<PublicEstate[] | null>(null);
  const [showArchived, setShowArchived] = useState(false);
  // "What do you have in Lekki?": filter by area, pick several, share once.
  const [area, setArea] = useState("");
  const [selected, setSelected] = useState<string[]>([]);
  const sharing = useShareEstates();

  useEffect(() => {
    sendHttpRequest({
      requestConfig: { url: ESTATE_API.ESTATES, method: HttpMethod.Get },
      successRes: (res) => setEstates(res.data.data.estates as PublicEstate[]),
    });
  }, [sendHttpRequest]);

  const archived = estates?.filter((estate) => estate.status === EstateStatus.Archived) ?? [];
  const areas = useMemo(
    () => [...new Set((estates ?? []).map((estate) => estate.location.area?.trim()).filter((value): value is string => Boolean(value)))].sort((a, b) => a.localeCompare(b)),
    [estates]
  );
  const shown =
    estates?.filter((estate) => (showArchived || estate.status === EstateStatus.Active) && (!area || estate.location.area?.trim() === area)) ?? [];
  const chosen = selected.filter((id) => shown.some((estate) => estate.id === id));
  const select = (id: string, on: boolean) => setSelected((current) => (on ? [...current, id] : current.filter((item) => item !== id)));

  return (
    <>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <PageHeader title={estatesContent.title} description={isOwner ? estatesContent.ownerDescription : estatesContent.repDescription} />
        {isOwner && (
          <ButtonLink href={ROUTES.ESTATE_NEW} className="mb-6 hidden shrink-0 sm:inline-flex">
            {estatesContent.add}
          </ButtonLink>
        )}
      </div>
      <FormError message={error} />
      {areas.length > 1 && (
        <div className="mb-4 max-w-xs">
          <Select
            label={estatePageContent.areaFilter}
            value={area}
            onChange={(event) => setArea(event.target.value)}
            options={[{ value: "", label: estatePageContent.allAreas }, ...areas.map((value) => ({ value, label: value }))]}
          />
        </div>
      )}
      {chosen.length > 0 && (
        <div role="region" aria-label={estatePageContent.selected(chosen.length)} className="mb-4 flex flex-col gap-2 rounded-c12 border border-c1a5c48 bg-ce6f0ec p-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-c14 font-inter-600 text-c0f172a">{estatePageContent.selected(chosen.length)}</p>
          <div className="grid grid-cols-2 gap-2 sm:flex">
            <Button isLoading={sharing.isLoading} onClick={() => sharing.share(chosen)}>
              {estatePageContent.shareSelected(chosen.length)}
            </Button>
            <Button variant={ButtonVariant.Secondary} onClick={() => setSelected([])}>
              {estatePageContent.clearSelection}
            </Button>
          </div>
        </div>
      )}
      <FormError message={sharing.error} />
      {!estates && !error && <LoadingState message={estatesContent.loading} />}
      {estates && shown.length === 0 && <EmptyState message={isOwner ? estatesContent.emptyOwner : estatesContent.empty} />}
      {shown.length > 0 && (
        <ul aria-label={estatesContent.title} className="grid gap-3 md:grid-cols-2">
          {shown.map((estate) => (
            <EstateCard key={estate.id} estate={estate} selected={chosen.includes(estate.id)} onSelect={select} />
          ))}
        </ul>
      )}
      {archived.length > 0 && (
        <button
          type="button"
          onClick={() => setShowArchived((value) => !value)}
          className="mt-4 inline-flex min-h-11 items-center text-c14 font-inter-600 text-c1a5c48 underline underline-offset-4"
        >
          {showArchived ? estatesContent.hideArchived : `${estatesContent.showArchived} (${archived.length})`}
        </button>
      )}
      {/* UI-M: Add estate is the FAB on phones, the header button from 640 px. */}
      {isOwner && <Fab href={ROUTES.ESTATE_NEW} label={estatesContent.add} icon={IconName.Estate} />}
    </>
  );
}
