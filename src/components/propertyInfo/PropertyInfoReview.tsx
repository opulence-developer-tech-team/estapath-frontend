"use client";

import Button from "@/components/shared/Button";
import FormError from "@/components/shared/FormError";
import PropertyInfoView from "@/components/propertyInfo/PropertyInfoView";
import { useHttp } from "@/hooks/useHttp";
import { propertyInfoApi } from "@/constants/estate";
import { propertyInfoContent, SECTION_LABELS } from "@/resources/propertyInfo";
import { PropertyInfoReviewProps } from "@/types/propertyInfo";
import { changedSections } from "@/utils/propertyInfo";
import { ButtonVariant, HttpMethod } from "@/utils/enum";

// The approve view: what changed since the version the draft started from,
// the whole draft as it will be used, then Approve.
export default function PropertyInfoReview({ draft, basedOn, market, plans, onApproved, onBack }: PropertyInfoReviewProps) {
  const { sendHttpRequest, isLoading, error } = useHttp();
  const changed = basedOn ? changedSections(draft.content, basedOn.content) : [];
  const title = propertyInfoContent.reviewTitle(draft.version);

  const approve = () =>
    sendHttpRequest({ requestConfig: { url: `${propertyInfoApi(draft.id)}/approve`, method: HttpMethod.Patch }, successRes: onApproved });

  return (
    <section aria-label={title} className="flex flex-col gap-5 rounded-c16 border border-c1a5c48 bg-cffffff p-4 shadow-card sm:p-6">
      <h2 className="text-c18 font-inter-700 text-c13201b">{title}</h2>
      <div role="status" className="rounded-c12 bg-ce4edfb px-4 py-3 text-c14 text-c1d4b99">
        {!basedOn ? (
          propertyInfoContent.firstVersion
        ) : changed.length ? (
          <>
            <span className="font-inter-700">{propertyInfoContent.changedSince(basedOn.version)}: </span>
            {changed.map((section) => SECTION_LABELS[section]).join(", ")}
          </>
        ) : (
          propertyInfoContent.noChanges(basedOn.version)
        )}
      </div>
      <PropertyInfoView content={draft.content} market={market} plans={plans} changed={changed} />
      <p className="border-t border-ce7ece9 pt-4 text-c14 text-c55625c">{propertyInfoContent.approveNote}</p>
      <FormError message={error} />
      <div className="grid grid-cols-2 gap-2 sm:flex">
        <Button isLoading={isLoading} onClick={approve}>
          {propertyInfoContent.approve}
        </Button>
        <Button variant={ButtonVariant.Secondary} onClick={onBack}>
          {propertyInfoContent.back}
        </Button>
      </div>
    </section>
  );
}
