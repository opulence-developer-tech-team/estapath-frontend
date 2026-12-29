import Link from "@/components/shared/PageLink";
import CampaignStatusBadge from "@/components/campaigns/CampaignStatusBadge";
import { campaignPage } from "@/constants/campaign";
import { PLATFORM_LABELS, campaignsContent } from "@/resources/campaigns";
import { CampaignRowProps } from "@/types/campaign";

// One campaign: name, code and platform, then its results, in one compact row.
export default function CampaignRow({ campaign }: CampaignRowProps) {
  const { stats } = campaign;
  return (
    <li>
      <Link
        href={campaignPage(campaign.id)}
        className="flex min-h-16 flex-col gap-1 px-4 py-3 transition-colors hover:bg-cf8fafc focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-inset focus-visible:ring-ce6f0ec md:grid md:grid-cols-[minmax(0,1.6fr)_8rem_minmax(0,1.4fr)] md:items-center md:gap-4"
      >
        <span className="flex min-w-0 items-center justify-between gap-3 md:block">
          <span className="min-w-0">
            <span className="block truncate text-c16 font-inter-700 text-c0f172a">{campaign.name}</span>
            <span className="block truncate text-c14 text-c5b6b80">
              <span className="font-inter-600 tabular-nums text-c334155">{campaign.refCode}</span> · {PLATFORM_LABELS[campaign.platform]}
            </span>
          </span>
          <span className="shrink-0 md:hidden">
            <CampaignStatusBadge status={campaign.status} />
          </span>
        </span>
        <span className="hidden md:block">
          <CampaignStatusBadge status={campaign.status} />
        </span>
        <span className="text-c14 tabular-nums text-c334155">
          {[campaignsContent.links(stats.links), campaignsContent.clicks(stats.clicks), campaignsContent.buyers(stats.buyers)].join(" · ")}
        </span>
      </Link>
    </li>
  );
}
