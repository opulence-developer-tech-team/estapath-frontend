import Link from "@/components/shared/PageLink";
import Icon from "@/components/shared/Icon";
import { ROUTES } from "@/constants/auth";
import { BUYERS_IMPORTED_NO_REP, buyersOfRep } from "@/constants/buyer";
import { todayContent } from "@/resources/today";
import { TeamLinesProps } from "@/types/today";
import { formatMoney } from "@/utils/money";
import { IconName } from "@/utils/enum";

// The Owner's own list: one line each for the debts of buyers nobody has,
// imported buyers nobody has, and the buyers of anyone whose access has
// ended (15 §3.1, §3.2). Nothing is reassigned by itself.
export default function TeamLines({ team, locale }: TeamLinesProps) {
  const lines = [
    team.noRepOverdue && {
      key: "overdue",
      href: ROUTES.COLLECTIONS,
      text: todayContent.noRepOverdue(team.noRepOverdue.buyers, formatMoney(team.noRepOverdue.overdueMinor, team.noRepOverdue.currency, locale)),
    },
    ...team.withoutAccess.map((person) => ({ key: person.id, href: buyersOfRep(person.id), text: todayContent.withoutAccess(person.buyers, person.name) })),
    team.noRepImported > 0 && { key: "imported", href: BUYERS_IMPORTED_NO_REP, text: todayContent.noRepImported(team.noRepImported) },
  ].filter((line) => line !== null && line !== false);
  if (!lines.length) return null;
  return (
    <ul aria-label={todayContent.teamLines} className="divide-y divide-cf1f5f9 overflow-hidden rounded-c12 border border-ce2e8f0 bg-cffffff shadow-card">
      {lines.map((line) => (
        <li key={line.key}>
          <Link href={line.href} className="flex min-h-12 items-center justify-between gap-3 px-4 py-3 text-c16 font-inter-500 text-c0f172a hover:bg-cf8fafc">
            <span className="min-w-0 break-words">{line.text}</span>
            <Icon name={IconName.ArrowRight} className="text-c5b6b80" />
          </Link>
        </li>
      ))}
    </ul>
  );
}
