"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useSelector } from "react-redux";
import Button from "@/components/shared/Button";
import EmptyState from "@/components/shared/EmptyState";
import FormError from "@/components/shared/FormError";
import LoadingState from "@/components/shared/LoadingState";
import StatusBadge from "@/components/shared/StatusBadge";
import PropertyInfoEditor from "@/components/propertyInfo/PropertyInfoEditor";
import PropertyInfoReview from "@/components/propertyInfo/PropertyInfoReview";
import PropertyInfoView from "@/components/propertyInfo/PropertyInfoView";
import { useHttp } from "@/hooks/useHttp";
import { propertyInfoWrites, writesSettled } from "@/lib/pendingWrites";
import { useMarket } from "@/hooks/useMarket";
import { ESTATE_API, propertyInfoApi } from "@/constants/estate";
import { propertyInfoContent, VERSION_STATUS_LABELS } from "@/resources/propertyInfo";
import { RootState } from "@/store/redux";
import { PublicPaymentPlan } from "@/types/paymentPlan";
import { PropertyInfoPanelProps, PublicVersion, VersionSummary } from "@/types/propertyInfo";
import { formatDateTime } from "@/utils/format";
import { BadgeTone, ButtonVariant, EstateStatus, HttpMethod, PropertyInfoStatus, Role, LoadingShape } from "@/utils/enum";

enum Mode {
  View = "view",
  Edit = "edit",
  Review = "review",
}

const VERSION_TONES: Record<PropertyInfoStatus, BadgeTone> = {
  [PropertyInfoStatus.Approved]: BadgeTone.Good,
  [PropertyInfoStatus.Draft]: BadgeTone.Pending,
  [PropertyInfoStatus.Discarded]: BadgeTone.Neutral,
};

// The estate's property information: the approved version everyone sees;
// for Owner/Admins, the open draft to edit, review and approve or discard,
// and the version history.
export default function PropertyInfoPanel({ estate, onChange }: PropertyInfoPanelProps) {
  const isOwner = useSelector((state: RootState) => state.auth.user?.role) === Role.OwnerAdmin;
  const canChange = isOwner && estate.status === EstateStatus.Active;
  const { market } = useMarket();
  const { sendHttpRequest: load, error: loadError } = useHttp();
  const action = useHttp();
  const [versions, setVersions] = useState<VersionSummary[] | null>(null);
  const [approved, setApproved] = useState<PublicVersion | null>(null);
  const [draft, setDraft] = useState<PublicVersion | null>(null);
  const [plans, setPlans] = useState<PublicPaymentPlan[]>([]);
  const [mode, setMode] = useState(Mode.View);
  // ?edit=<section>: opened from one of the AI's missing items.
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const linkedSection = canChange ? searchParams.get("edit") : null;
  const startedFromLink = useRef(false);

  // Each reload has a number; only the latest one's answers are used. On a
  // slow network a reload started before a discard can answer after the one
  // started by it, and would bring the discarded draft back.
  const latestLoad = useRef(0);

  const fetchVersion = useCallback(
    (summary: VersionSummary | undefined, set: (version: PublicVersion | null) => void, loadNumber: number) => {
      if (!summary) return set(null);
      load({
        requestConfig: { url: propertyInfoApi(summary.id), method: HttpMethod.Get },
        successRes: (res) => {
          if (loadNumber === latestLoad.current) set(res.data.data.version as PublicVersion);
        },
      });
    },
    [load]
  );

  const refresh = useCallback(async () => {
    const loadNumber = ++latestLoad.current;
    // Questions accepted on the AI tab a moment ago may still be on their way.
    await writesSettled(propertyInfoWrites(estate.id));
    if (loadNumber !== latestLoad.current) return;
    load({
      requestConfig: { url: ESTATE_API.PROPERTY_INFO, method: HttpMethod.Get, params: { estateId: estate.id } },
      successRes: (res) => {
        if (loadNumber !== latestLoad.current) return;
        const list = res.data.data.versions as VersionSummary[];
        fetchVersion(
          list.find((version) => version.status === PropertyInfoStatus.Approved),
          setApproved,
          loadNumber
        );
        fetchVersion(
          list.find((version) => version.status === PropertyInfoStatus.Draft),
          setDraft,
          loadNumber
        );
        setVersions(list);
      },
    });
    load({
      requestConfig: { url: ESTATE_API.PAYMENT_PLANS, method: HttpMethod.Get, params: { estateId: estate.id } },
      successRes: (res) => setPlans(res.data.data.paymentPlans as PublicPaymentPlan[]),
    });
  }, [load, fetchVersion, estate.id]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  // Back to the plain page address once the linked edit is over.
  const clearLink = () => {
    if (searchParams.get("edit")) router.replace(pathname);
  };

  const changed = () => {
    setMode(Mode.View);
    clearLink();
    void refresh();
    onChange();
  };

  const startDraft = () =>
    action.sendHttpRequest({
      requestConfig: { url: ESTATE_API.PROPERTY_INFO, method: HttpMethod.Post, body: { estateId: estate.id } },
      successRes: (res) => {
        setDraft(res.data.data.version as PublicVersion);
        setMode(Mode.Edit);
        void refresh();
        onChange();
      },
    });

  const discard = () => {
    if (!draft || !window.confirm(propertyInfoContent.confirmDiscard)) return;
    action.sendHttpRequest({ requestConfig: { url: `${propertyInfoApi(draft.id)}/discard`, method: HttpMethod.Patch }, successRes: changed });
  };

  // A missing item's link opens the editor at that section: in the open
  // draft, or in a new one started once for the link.
  const noDraftYet = Boolean(versions) && !versions?.some((version) => version.status === PropertyInfoStatus.Draft);
  useEffect(() => {
    if (!linkedSection || !noDraftYet || startedFromLink.current) return;
    startedFromLink.current = true;
    startDraft();
    // startDraft is recreated each render; this runs once per link.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [linkedSection, noDraftYet]);

  const draftSummary = versions?.find((version) => version.status === PropertyInfoStatus.Draft);
  const approvedSummary = versions?.find((version) => version.status === PropertyInfoStatus.Approved);
  const ready = versions && market && (!draftSummary || draft) && (!approvedSummary || approved);

  if (!ready) return loadError ? <FormError message={loadError} /> : <LoadingState message={propertyInfoContent.loading} shape={LoadingShape.Form} />;

  if (mode === Mode.Review && draft) {
    const basedOn = approved && draft.basedOnVersion === approved.version ? approved : null;
    return <PropertyInfoReview estate={estate} draft={draft} basedOn={basedOn} market={market} plans={plans} onApproved={changed} onBack={() => setMode(Mode.View)} />;
  }
  if ((mode === Mode.Edit || linkedSection) && draft) {
    return (
      <PropertyInfoEditor
        key={draft.updatedAt}
        draft={draft}
        market={market}
        plans={plans}
        focusSection={linkedSection}
        onSaved={changed}
        onCancel={() => {
          setMode(Mode.View);
          clearLink();
        }}
      />
    );
  }

  return (
    <section aria-labelledby="estate-info" className="flex flex-col gap-4">
      <div>
        <h2 id="estate-info" className="text-c18 font-inter-700 text-c0f172a">
          {propertyInfoContent.title}
        </h2>
        <p className="mt-1 text-c14 text-c5b6b80">{propertyInfoContent.intro}</p>
      </div>
      <FormError message={action.error} />

      {isOwner && draft && (
        <div role="region" aria-label={propertyInfoContent.draftHeading(draft.version)} className="flex flex-col gap-3 rounded-c12 border border-c1d4b99 bg-ce4edfb p-4">
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-c16 font-inter-700 text-c0f172a">{propertyInfoContent.draftHeading(draft.version)}</p>
            <StatusBadge label={VERSION_STATUS_LABELS[draft.status]} tone={BadgeTone.Pending} />
          </div>
          <p className="text-c14 text-c334155">{propertyInfoContent.draftBasedOn(draft.basedOnVersion)}</p>
          {canChange && (
            <div className="grid gap-2 sm:flex">
              <Button onClick={() => setMode(Mode.Review)}>{propertyInfoContent.review}</Button>
              <Button variant={ButtonVariant.Secondary} onClick={() => setMode(Mode.Edit)}>
                {propertyInfoContent.continueEditing}
              </Button>
              <Button variant={ButtonVariant.Danger} isLoading={action.isLoading} onClick={discard}>
                {propertyInfoContent.discard}
              </Button>
            </div>
          )}
          {!canChange && (
            <Button variant={ButtonVariant.Danger} className="self-start" isLoading={action.isLoading} onClick={discard}>
              {propertyInfoContent.discard}
            </Button>
          )}
        </div>
      )}

      {canChange && !draft && (
        <Button className="self-start" isLoading={action.isLoading} onClick={startDraft}>
          {approved ? propertyInfoContent.startEditing : propertyInfoContent.startFirst}
        </Button>
      )}

      {approved ? (
        <div role="region" aria-label={propertyInfoContent.approvedHeading(approved.version)} className="rounded-c12 border border-ce2e8f0 bg-cffffff p-4 shadow-card sm:p-6">
          <div className="mb-4 flex flex-wrap items-center gap-2">
            <p className="text-c16 font-inter-700 text-c0f172a">{propertyInfoContent.approvedHeading(approved.version)}</p>
            <StatusBadge label={VERSION_STATUS_LABELS[approved.status]} tone={BadgeTone.Good} />
            {approved.approvedAt && <span className="text-c14 text-c5b6b80">{propertyInfoContent.approvedOn(formatDateTime(approved.approvedAt))}</span>}
          </div>
          <PropertyInfoView content={approved.content} market={market} plans={plans} />
        </div>
      ) : (
        <EmptyState message={isOwner ? propertyInfoContent.noneApproved : propertyInfoContent.noneApprovedRep} />
      )}

      {isOwner && versions.length > 0 && (
        <section aria-labelledby="info-history" className="flex flex-col gap-2">
          <h3 id="info-history" className="text-c16 font-inter-700 text-c0f172a">
            {propertyInfoContent.history}
          </h3>
          <ul aria-label={propertyInfoContent.historyLabel} className="divide-y divide-cf1f5f9 rounded-c12 border border-ce2e8f0 bg-cffffff">
            {versions.map((version) => (
              <li key={version.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-c14">
                <span className="font-inter-600 tabular-nums text-c0f172a">v{version.version}</span>
                <span className="flex items-center gap-2 text-c5b6b80">
                  {formatDateTime(version.approvedAt ?? version.updatedAt)}
                  <StatusBadge label={VERSION_STATUS_LABELS[version.status]} tone={VERSION_TONES[version.status]} />
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </section>
  );
}
