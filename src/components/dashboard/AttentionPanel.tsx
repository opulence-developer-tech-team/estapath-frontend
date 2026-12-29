import Link from "@/components/shared/PageLink";
import Icon from "@/components/shared/Icon";
import { ROUTES } from "@/constants/auth";
import { buyerPage } from "@/constants/buyer";
import { salePage } from "@/constants/sale";
import { collectionsContent } from "@/resources/collections";
import { formatMoney } from "@/utils/money";
import { dashboardContent } from "@/resources/dashboard";
import { cardDescriptions } from "@/resources/cards";
import { INSPECTION_TYPE_LABELS } from "@/resources/inspectionsCard";
import { AttentionPanelProps } from "@/types/dashboard";
import { formatInZone } from "@/utils/format";
import { IconName } from "@/utils/enum";

const ITEM = "flex min-h-12 flex-col justify-center gap-0.5 px-4 py-2.5 transition-colors hover:bg-cf8fafc focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-inset focus-visible:ring-ce6f0ec";

const Group = ({ id, icon, title, description, count, shown, children }: { id: string; icon: IconName; title: string; description: string; count: number; shown: number; children: React.ReactNode }) => (
  <div>
    <h3 id={id} className="flex items-center gap-2 px-4 pt-4 text-c14 font-inter-700 text-c0f172a">
      <Icon name={icon} className="size-4 text-c5b6b80" />
      {title}
      <span className="tabular-nums text-c5b6b80">({count})</span>
    </h3>
    {/* UI-M B3: what the group counts. */}
    <p className="px-4 pt-1 pb-2 text-body-s text-c5b6b80">{description}</p>
    <ul aria-labelledby={id} className="divide-y divide-cf1f5f9">
      {children}
    </ul>
    {count > shown && <p className="px-4 py-2 text-c14 text-c5b6b80">{dashboardContent.more(count - shown)}</p>}
  </div>
);

// Overdue next actions, today's inspections and (Owner/Admin) buyers with
// nobody assigned. Each item opens the buyer.
export default function AttentionPanel({ summary, isOwner, locale, timezone }: AttentionPanelProps) {
  const { overdueNextActions: overdue, inspectionsToday: today, overdueInstalments: behind, unassigned } = summary.attention;
  const nothing = overdue.count === 0 && today.count === 0 && behind.count === 0 && (!unassigned || unassigned.count === 0);

  return (
    <section aria-labelledby="needs-attention" className="overflow-hidden rounded-c12 border border-ce2e8f0 bg-cffffff shadow-card">
      <h2 id="needs-attention" className="border-b border-cf1f5f9 px-4 py-3 text-c16 font-inter-700 text-c0f172a">
        {dashboardContent.needsAttention}
      </h2>
      {nothing ? (
        <p className="px-4 py-6 text-c14 text-c5b6b80">{dashboardContent.nothingNeedsAttention}</p>
      ) : (
        <div className="divide-y divide-cf1f5f9">
          {overdue.count > 0 && (
            <Group id="attention-overdue" icon={IconName.Alert} title={dashboardContent.overdueTitle} description={cardDescriptions.overdueNextActions} count={overdue.count} shown={overdue.items.length}>
              {overdue.items.map((buyer) => (
                <li key={buyer.id}>
                  <Link href={buyerPage(buyer.id)} className={ITEM}>
                    <span className="truncate text-c16 font-inter-600 text-c0f172a">{buyer.name}</span>
                    <span className="flex min-w-0 items-center gap-1 text-c14 text-c334155">
                      <span className="truncate">{buyer.nextAction}</span>
                      {buyer.nextActionAt && (
                        <span className="flex shrink-0 items-center gap-1 font-inter-600 tabular-nums text-cbe123c">
                          · <Icon name={IconName.Alert} className="size-3.5" />
                          {formatInZone(buyer.nextActionAt, timezone, locale)}
                        </span>
                      )}
                    </span>
                  </Link>
                </li>
              ))}
            </Group>
          )}
          {behind.count > 0 && (
            <Group id="attention-instalments" icon={IconName.Money} title={dashboardContent.overdueInstalmentsTitle} description={cardDescriptions.overdueInstalments} count={behind.count} shown={behind.items.length}>
              {behind.items.map((item) => (
                <li key={item.saleId}>
                  <Link href={salePage(item.saleId)} className={ITEM}>
                    <span className="truncate text-c16 font-inter-600 text-c0f172a">{item.buyer.name}</span>
                    <span className="flex min-w-0 items-center gap-1 text-c14 text-c334155">
                      <span className="truncate">{collectionsContent.unitLine(item.unit.label, item.estate.name)}</span>
                      <span className="flex shrink-0 items-center gap-1 font-inter-600 tabular-nums text-cbe123c">
                        · <Icon name={IconName.Alert} className="size-3.5" />
                        {dashboardContent.overdueInstalmentLine(formatMoney(item.overdueMinor, summary.collections.currency, locale), collectionsContent.daysOverdue(item.daysOverdue))}
                      </span>
                    </span>
                  </Link>
                </li>
              ))}
            </Group>
          )}
          {today.count > 0 && (
            <Group id="attention-today" icon={IconName.Calendar} title={dashboardContent.todayTitle} description={cardDescriptions.inspectionsToday} count={today.count} shown={today.items.length}>
              {today.items.map((inspection) => (
                <li key={inspection.id}>
                  <Link href={buyerPage(inspection.buyer.id)} className={ITEM}>
                    <span className="truncate text-c16 font-inter-600 text-c0f172a">{inspection.buyer.name}</span>
                    <span className="truncate text-c14 text-c334155">
                      <span className="tabular-nums">{formatInZone(inspection.scheduledAt, timezone, locale)}</span> · {INSPECTION_TYPE_LABELS[inspection.type]} ·{" "}
                      {inspection.estate.name}
                    </span>
                  </Link>
                </li>
              ))}
            </Group>
          )}
          {isOwner && unassigned && unassigned.count > 0 && (
            <Group id="attention-unassigned" icon={IconName.UserQuestion} title={dashboardContent.unassignedTitle} description={cardDescriptions.unassigned} count={unassigned.count} shown={unassigned.items.length}>
              {unassigned.items.map((buyer) => (
                <li key={buyer.id}>
                  <Link href={buyerPage(buyer.id)} className={ITEM}>
                    <span className="truncate text-c16 font-inter-600 text-c0f172a">{buyer.name}</span>
                    <span className="truncate text-c14 text-c5b6b80">{buyer.nextAction ?? dashboardContent.noNextAction}</span>
                  </Link>
                </li>
              ))}
            </Group>
          )}
        </div>
      )}
      <div className="flex flex-wrap gap-x-6 gap-y-1 border-t border-cf1f5f9 px-4 py-3 text-c14 font-inter-600">
        <Link href={ROUTES.BUYERS} className="text-c1a5c48 underline underline-offset-4">
          {dashboardContent.seeAllBuyers}
        </Link>
        <Link href={ROUTES.INSPECTIONS} className="text-c1a5c48 underline underline-offset-4">
          {dashboardContent.seeAllInspections}
        </Link>
        <Link href={ROUTES.COLLECTIONS} className="text-c1a5c48 underline underline-offset-4">
          {dashboardContent.seeCollections}
        </Link>
      </div>
    </section>
  );
}
