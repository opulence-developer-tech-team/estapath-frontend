"use client";

import Button from "@/components/shared/Button";
import FormError from "@/components/shared/FormError";
import PropertyInfoView from "@/components/propertyInfo/PropertyInfoView";
import { useState } from "react";
import { useHttp } from "@/hooks/useHttp";
import { useAiImpact } from "@/hooks/useAiImpact";
import { propertyInfoApi } from "@/constants/estate";
import { propertyInfoContent, SECTION_LABELS } from "@/resources/propertyInfo";
import { PropertyInfoReviewProps } from "@/types/propertyInfo";
import { changedSections } from "@/utils/propertyInfo";
import { AiImpactChange, ButtonVariant, HttpMethod } from "@/utils/enum";

// The approve view: what changed since the version the draft started from,
// the whole draft as it will be used, then Approve.
export default function PropertyInfoReview({ estate, draft, basedOn, market, plans, onApproved, onBack }: PropertyInfoReviewProps) {
  const { sendHttpRequest, isLoading, error } = useHttp();
  const { impactOf, isChecking } = useAiImpact();
  const [problem, setProblem] = useState<string | null>(null);
  const changed = basedOn ? changedSections(draft.content, basedOn.content) : [];
  const title = propertyInfoContent.reviewTitle(draft.version);
  const unanswered = draft.content.faqs.filter((faq) => !faq.answer.trim()).length;

  // Warn first when this version would leave the AI without something it
  // needs (spec §15 item 13); the API refuses unanswered questions anyway.
  const approve = async () => {
    if (unanswered) return setProblem(propertyInfoContent.unanswered(unanswered));
    setProblem(null);
    const impact = await impactOf(estate.id, { change: AiImpactChange.ApproveVersion, targetId: draft.id });
    if (impact?.wouldDeactivate && !window.confirm(propertyInfoContent.confirmAiStops(estate.name, impact.missingAfter.map((item) => item.label.toLowerCase())))) return;
    sendHttpRequest({ requestConfig: { url: `${propertyInfoApi(draft.id)}/approve`, method: HttpMethod.Patch }, successRes: onApproved });
  };

  return (
    <section aria-label={title} className="flex flex-col gap-5 rounded-c12 border border-c1a5c48 bg-cffffff p-4 shadow-card sm:p-6">
      <h2 className="text-c18 font-inter-700 text-c0f172a">{title}</h2>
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
      <p className="border-t border-cf1f5f9 pt-4 text-c14 text-c5b6b80">{propertyInfoContent.approveNote}</p>
      <FormError message={problem ?? error} />
      <div className="grid grid-cols-2 gap-2 sm:flex">
        <Button isLoading={isLoading || isChecking} onClick={approve}>
          {propertyInfoContent.approve}
        </Button>
        <Button variant={ButtonVariant.Secondary} onClick={onBack}>
          {propertyInfoContent.back}
        </Button>
      </div>
    </section>
  );
}
