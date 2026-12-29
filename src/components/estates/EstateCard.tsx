import Link from "@/components/shared/PageLink";
import StatusBadge from "@/components/shared/StatusBadge";
import AiBadge from "@/components/ai/AiBadge";
import { estatePage } from "@/constants/estate";
import { estatePageContent } from "@/resources/estatePage";
import { ESTATE_STATUS_LABELS, estatesContent } from "@/resources/estates";
import { EstateCardProps } from "@/types/estate";
import { placeLine } from "@/utils/format";
import { BadgeTone, EstateStatus } from "@/utils/enum";

// One estate on the list: where it is, how many units are left, and whether
// the AI has approved information to work from.
export default function EstateCard({ estate, selected, onSelect }: EstateCardProps) {
  const summary = estate.summary;
  const approved = summary?.propertyInfo.approvedVersion ?? null;
  // Only a published page can be shared (10 December).
  const shareable = Boolean(onSelect) && estate.page.published && estate.status === EstateStatus.Active;

  return (
    <li className="flex h-full flex-col rounded-c12 border border-ce2e8f0 bg-cffffff shadow-card transition-colors has-[a:hover]:border-c1a5c48 has-checked:border-c1a5c48">
      <Link href={estatePage(estate.id)} className="group flex flex-1 flex-col gap-3 rounded-c12 p-4 sm:p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-c18 font-inter-700 wrap-break-word text-c0f172a">{estate.name}</p>
            {placeLine(estate.location) && <p className="mt-0.5 text-c14 text-c5b6b80">{placeLine(estate.location)}</p>}
          </div>
          {estate.status === EstateStatus.Archived ? (
            <StatusBadge label={ESTATE_STATUS_LABELS[estate.status]} tone={BadgeTone.Neutral} />
          ) : (
            <span aria-hidden className="text-c20 text-c1a5c48 transition-transform group-hover:translate-x-0.5">
              →
            </span>
          )}
        </div>
        {summary && (
          <div className="mt-auto flex flex-wrap items-center gap-x-3 gap-y-2 border-t border-cf1f5f9 pt-3 text-c14 text-c334155">
            <span className="tabular-nums">
              {estatesContent.units(summary.units.total)} · {estatesContent.available(summary.units.available)}
            </span>
            <span className="tabular-nums">{estatesContent.plans(summary.paymentPlans)}</span>
            <StatusBadge
              label={approved ? estatesContent.infoApproved(approved) : summary.propertyInfo.hasDraft ? estatesContent.infoDraft : estatesContent.infoNone}
              tone={approved ? BadgeTone.Good : summary.propertyInfo.hasDraft ? BadgeTone.Pending : BadgeTone.Neutral}
            />
            {estate.status === EstateStatus.Active && <AiBadge ai={summary.ai} />}
          </div>
        )}
      </Link>
      {shareable && (
        <label className="mx-4 mb-3 flex min-h-11 cursor-pointer items-center gap-3 border-t border-cf1f5f9 pt-2 text-c14 font-inter-600 text-c0f172a sm:mx-5">
          <input type="checkbox" checked={Boolean(selected)} onChange={(event) => onSelect!(estate.id, event.target.checked)} className="size-5 accent-c1a5c48" aria-label={estatePageContent.select(estate.name)} />
          {estatePageContent.share}
        </label>
      )}
    </li>
  );
}
