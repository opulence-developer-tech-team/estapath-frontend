"use client";

import { useSelector } from "react-redux";
import BuyerCard from "@/components/buyers/BuyerCard";
import { CHANNEL_LABELS, INTEREST_TYPE_LABELS, LOCATION_LABELS, SOURCE_LABELS, budgetLine, buyersContent } from "@/resources/buyers";
import { RootState } from "@/store/redux";
import { DetailsCardProps } from "@/types/buyer";
import { formatDateInZone, formatInZone } from "@/utils/format";
import { formatMoney } from "@/utils/money";
import { BuyerLocationType } from "@/utils/enum";

// The buyer's details as a list; empty ones are left out.
export default function DetailsCard({ buyer, estateNames, campaignName }: DetailsCardProps) {
  const organization = useSelector((state: RootState) => state.auth.organization);
  const locale = organization?.locale;
  const money = (minor?: number) => (minor === undefined ? undefined : formatMoney(minor, buyer.currency, locale));
  const lives = [LOCATION_LABELS[buyer.locationType], buyer.locationType === BuyerLocationType.Abroad ? buyer.countryCode : undefined, buyer.city]
    .filter(Boolean)
    .join(" · ");
  const interests = [
    ...buyer.interests.unitTypes.map((type) => INTEREST_TYPE_LABELS[type]),
    ...buyer.interests.estateIds.map((id) => estateNames.get(id)).filter(Boolean),
    buyer.interests.notes,
  ]
    .filter(Boolean)
    .join(" · ");

  const rows: [string, string | undefined][] = [
    [buyersContent.from, SOURCE_LABELS[buyer.source]],
    [buyersContent.campaignLabel, campaignName],
    [buyersContent.lives, lives],
    [buyersContent.budget, budgetLine(money(buyer.budgetMinMinor), money(buyer.budgetMaxMinor))],
    [buyersContent.interests, interests],
    [buyersContent.prefers, CHANNEL_LABELS[buyer.preferredChannel]],
    [buyersContent.lastContact, buyer.lastContactAt ? formatInZone(buyer.lastContactAt, organization?.timezone, locale) : undefined],
    [buyersContent.enquired, formatDateInZone(buyer.enquiredAt, organization?.timezone, locale)],
    [buyersContent.notes, buyer.notes],
  ];

  return (
    <BuyerCard id="buyer-details" title={buyersContent.detailsTitle}>
      <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-[10rem_minmax(0,1fr)]">
        {rows
          .filter(([, value]) => value)
          .map(([label, value]) => (
            <div key={label} className="contents">
              <dt className="text-c14 font-inter-500 text-c55625c">{label}</dt>
              <dd className="mb-2 text-c16 text-c13201b tabular-nums sm:mb-0 whitespace-pre-line">{value}</dd>
            </div>
          ))}
      </dl>
    </BuyerCard>
  );
}
