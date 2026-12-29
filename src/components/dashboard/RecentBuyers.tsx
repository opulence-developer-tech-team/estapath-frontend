import Link from "@/components/shared/PageLink";
import BuyerListHeader from "@/components/buyers/BuyerListHeader";
import BuyerRow from "@/components/buyers/BuyerRow";
import { ROUTES } from "@/constants/auth";
import { dashboardContent } from "@/resources/dashboard";
import { RecentBuyersProps } from "@/types/dashboard";

// The newest buyers: a table from md up (the buyers list's own header and
// rows), the compact list on a phone.
export default function RecentBuyers({ buyers, showAssignee, locale, timezone, now }: RecentBuyersProps) {
  return (
    <section aria-labelledby="recent-buyers" className="overflow-hidden rounded-c12 border border-ce2e8f0 bg-cffffff shadow-card">
      <div className="flex items-center justify-between gap-3 border-b border-cf1f5f9 px-4 py-3">
        <h2 id="recent-buyers" className="text-c16 font-inter-700 text-c0f172a">
          {dashboardContent.recentBuyers}
        </h2>
        <Link href={ROUTES.BUYERS} className="text-c14 font-inter-600 text-c1a5c48 underline underline-offset-4">
          {dashboardContent.seeAllBuyers}
        </Link>
      </div>
      <BuyerListHeader showAssignee={showAssignee} />
      <ul aria-label={dashboardContent.recentBuyersLabel} className="divide-y divide-cf1f5f9">
        {buyers.map((buyer) => (
          <BuyerRow key={buyer.id} buyer={buyer} showAssignee={showAssignee} locale={locale} timezone={timezone} now={now} />
        ))}
      </ul>
    </section>
  );
}
