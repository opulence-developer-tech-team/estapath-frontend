import Link from "@/components/shared/PageLink";
import Icon from "@/components/shared/Icon";
import { ROUTES } from "@/constants/auth";
import { buyersWithStage } from "@/constants/buyer";
import { metricListPage } from "@/constants/metrics";
import { STAGE_LABELS, STAGE_ORDER } from "@/resources/buyers";
import { dashboardContent } from "@/resources/dashboard";
import { cardDescriptions } from "@/resources/cards";
import { KeyNumbersProps } from "@/types/dashboard";
import { formatDateInZone } from "@/utils/format";
import { formatMoney } from "@/utils/money";
import { IconName, MetricKey } from "@/utils/enum";

const CARD = "rounded-c12 border border-ce2e8f0 bg-cffffff p-4 shadow-card md:p-6";
const LINK_CARD = `${CARD} group flex flex-col gap-4 transition-colors hover:border-c7c8ba1 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ce6f0ec`;

// The icon sits beside the label; the figure has the card's full width below.
const Figure = ({ icon, label, value }: { icon: IconName; label: string; value: number | string }) => (
  <span className="flex flex-col">
    <span className="flex items-start justify-between gap-3">
      <span className="min-w-0 text-c14 font-inter-600 text-c334155">{label}</span>
      <span aria-hidden className="hidden size-10 shrink-0 place-items-center rounded-c10 bg-cf1f5f9 text-c334155 sm:grid">
        <Icon name={icon} />
      </span>
    </span>
    {/* A money figure never breaks in the middle (P4-S5: "₦19 / 8,37 / 5,00 / 0" in a narrow card). */}
    <span className={`block font-inter-700 tabular-nums text-c0f172a ${typeof value === "number" ? "wrap-break-word text-c24 md:text-c30" : "whitespace-nowrap text-c24"}`}>{value}</span>
  </span>
);

// The row of key-number cards; each opens the list behind it. Three small
// cards per row from md up and the stage card on its own row: beside the
// sidebar, five columns left each card about 150 px, too narrow for a money
// figure or "Inspections this week" (P4-S5).
export default function KeyNumbers({ summary, isOwner, locale, timezone }: KeyNumbersProps) {
  const day = (value: string) => formatDateInZone(value, timezone, locale);
  const short = (value: string) => new Intl.DateTimeFormat(locale, { day: "numeric", month: "short", timeZone: timezone }).format(new Date(value));
  // The week's last day is the day before the next Monday.
  const weekLastDay = new Date(new Date(summary.weekEnd).getTime() - 12 * 3_600_000).toISOString();
  const stages = STAGE_ORDER.filter((stage) => summary.stageCounts[stage] > 0);

  return (
    <section aria-labelledby="key-numbers" className="grid grid-cols-2 items-start gap-4 md:grid-cols-3">
      <h2 id="key-numbers" className="sr-only">
        {dashboardContent.keyNumbers}
      </h2>
      <Link href={metricListPage(MetricKey.Enquiries)} className={LINK_CARD}>
        <Figure icon={IconName.UserPlus} label={dashboardContent.newThisMonth} value={summary.enquiredThisMonth} />
        <span className="text-body-s text-c5b6b80">{cardDescriptions.newThisMonth(day(summary.monthStart), isOwner)}</span>
        <span className="text-body-s text-c5b6b80">{cardDescriptions.newThisMonthRule(isOwner)}</span>
      </Link>
      <Link href={ROUTES.INSPECTIONS} className={LINK_CARD}>
        <Figure icon={IconName.Calendar} label={dashboardContent.inspectionsThisWeek} value={summary.inspectionsThisWeek} />
        <span className="text-body-s text-c5b6b80">{cardDescriptions.inspectionsThisWeek(short(summary.weekStart), short(weekLastDay), isOwner)}</span>
      </Link>
      <Link href={ROUTES.COLLECTIONS} className={`${LINK_CARD} col-span-2 md:col-span-1`}>
        <Figure icon={IconName.Trend} label={dashboardContent.collections} value={formatMoney(summary.collections.collectedMinor, summary.collections.currency, locale)} />
        <span className="text-body-s text-c5b6b80">{cardDescriptions.collectedThisMonth(day(summary.monthStart))}</span>
        <span className="text-c14 text-c334155">
          {summary.collections.pendingMinor > 0
            ? dashboardContent.collectionsPending(formatMoney(summary.collections.pendingMinor, summary.collections.currency, locale))
            : dashboardContent.collectionsNonePending}
        </span>
      </Link>
      <div className={`${CARD} col-span-2 flex flex-col gap-4 md:col-span-3`}>
        <Link href={ROUTES.BUYERS} className="rounded-c10 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ce6f0ec">
          <Figure icon={IconName.Layers} label={dashboardContent.byStage} value={summary.stageCounts.total} />
        </Link>
        <p className="-mt-2 text-body-s text-c5b6b80">{cardDescriptions.byStage(isOwner)}</p>
        {/* Compact: stage and count in two columns; each opens that stage's list. */}
        <ul aria-label={dashboardContent.byStage} className="grid grid-cols-2 gap-x-4 gap-y-0.5">
          {stages.map((stage) => (
            <li key={stage}>
              <Link
                href={buyersWithStage(stage)}
                className="flex min-h-8 items-center justify-between gap-2 py-1 rounded-c10 text-c14 text-c334155 hover:text-c1a5c48 hover:underline focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ce6f0ec"
              >
                <span className="min-w-0 leading-tight">{STAGE_LABELS[stage]}</span>
                <span className="font-inter-600 tabular-nums text-c0f172a">{summary.stageCounts[stage]}</span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
      <Link
        href={ROUTES.PERFORMANCE}
        className="col-span-2 flex min-h-12 items-center justify-between gap-3 rounded-c12 border border-ce2e8f0 bg-cffffff px-4 text-c16 font-inter-600 text-c1a5c48 shadow-card hover:bg-cf8fafc md:col-span-3"
      >
        {isOwner ? dashboardContent.seePerformance : dashboardContent.seeMyFigures}
        <Icon name={IconName.ArrowRight} />
      </Link>
    </section>
  );
}
