import Link from "next/link";
import StatusBadge from "@/components/shared/StatusBadge";
import { estatePage } from "@/constants/estate";
import { ESTATE_STATUS_LABELS, estatesContent } from "@/resources/estates";
import { EstateCardProps } from "@/types/estate";
import { placeLine } from "@/utils/format";
import { BadgeTone, EstateStatus } from "@/utils/enum";

// One estate on the list: where it is, how many units are left, and whether
// the AI has approved information to work from.
export default function EstateCard({ estate }: EstateCardProps) {
  const summary = estate.summary;
  const approved = summary?.propertyInfo.approvedVersion ?? null;

  return (
    <li>
      <Link
        href={estatePage(estate.id)}
        className="group flex h-full flex-col gap-3 rounded-c16 border border-cd5ddd9 bg-cffffff p-4 shadow-card transition-colors hover:border-c1a5c48 sm:p-5"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-c18 font-inter-700 break-words text-c13201b">{estate.name}</p>
            {placeLine(estate.location) && <p className="mt-0.5 text-c14 text-c55625c">{placeLine(estate.location)}</p>}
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
          <div className="mt-auto flex flex-wrap items-center gap-x-3 gap-y-2 border-t border-ce7ece9 pt-3 text-c14 text-c33413b">
            <span className="tabular-nums">
              {estatesContent.units(summary.units.total)} · {estatesContent.available(summary.units.available)}
            </span>
            <span className="tabular-nums">{estatesContent.plans(summary.paymentPlans)}</span>
            <StatusBadge
              label={approved ? estatesContent.infoApproved(approved) : summary.propertyInfo.hasDraft ? estatesContent.infoDraft : estatesContent.infoNone}
              tone={approved ? BadgeTone.Good : summary.propertyInfo.hasDraft ? BadgeTone.Pending : BadgeTone.Neutral}
            />
          </div>
        )}
      </Link>
    </li>
  );
}
