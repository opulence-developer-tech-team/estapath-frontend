"use client";

import Link from "@/components/shared/PageLink";
import { usePathname } from "next/navigation";
import { useHydrated } from "@/hooks/useHydrated";
import Icon from "@/components/shared/Icon";
import { cn } from "@/lib/utils";
import { NavItem, PrimaryNavProps } from "@/types/shared";
import { IconName } from "@/utils/enum";
import { navigationContent } from "@/resources/navigation";

export const isActive = (pathname: string, item: NavItem) => pathname === item.href || (!item.exact && pathname.startsWith(`${item.href}/`));

// One destination: the icon in a pill-shaped indicator (56 × 32 px, Material
// 3) with its label always shown underneath. The current page's pill is the
// primary tint and its label the primary green; aria-current says it too.
const Destination = ({ icon, label, active }: { icon: IconName; label: string; active: boolean }) => (
  <>
    <span
      className={cn(
        "grid h-8 w-14 place-items-center rounded-full transition-colors duration-200 ease-(--ease-standard)",
        active ? "bg-ce6f0ec text-c1a5c48" : "text-c334155 group-hover:bg-cf1f5f9"
      )}
    >
      <Icon name={icon} className="size-6" />
    </span>
    <span className={cn("text-label-m", active ? "font-inter-700 text-c1a5c48" : "font-inter-600 text-c334155")}>{label}</span>
  </>
);

const ITEM = "group flex flex-col items-center justify-center gap-1 focus-visible:outline-offset-[-2px]";

// UI-M: the phone's navigation bar (under 640 px) and the tablet's rail
// (640–1023 px), with the same destinations: the role's four pages and More.
// The desktop keeps the sidebar.
export function NavigationBar({ items, moreActive, moreOpen, onMore }: PrimaryNavProps) {
  const pathname = usePathname();
  // Doc 10 §8: the server's HTML shows the menu before the scripts run;
  // More needs them, so it is disabled until then (links work as links).
  const hydrated = useHydrated();
  return (
    <nav
      aria-label={navigationContent.mainLabel}
      data-nav-bar
      className="fixed inset-x-0 bottom-0 z-40 border-t border-ce2e8f0 bg-cffffff pr-[env(safe-area-inset-right)] pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)] sm:hidden"
    >
      <ul className="grid h-(--spacing-nav-bar) grid-cols-5">
        {items.map((item) => (
          <li key={item.href} className="min-w-0">
            <Link menu href={item.href} aria-current={isActive(pathname, item) ? "page" : undefined} className={cn(ITEM, "h-full")}>
              <Destination icon={item.icon ?? IconName.Dot} label={item.label} active={isActive(pathname, item)} />
            </Link>
          </li>
        ))}
        <li className="min-w-0">
          <button type="button" aria-haspopup="dialog" aria-expanded={moreOpen} onClick={onMore} disabled={!hydrated} className={cn(ITEM, "h-full w-full disabled:opacity-60")}>
            <Destination icon={IconName.More} label={navigationContent.more} active={moreActive} />
          </button>
        </li>
      </ul>
    </nav>
  );
}

export function NavigationRail({ items, moreActive, moreOpen, onMore }: PrimaryNavProps) {
  const pathname = usePathname();
  const hydrated = useHydrated();
  return (
    <nav
      aria-label={navigationContent.mainLabel}
      className="fixed top-(--spacing-c18) bottom-0 left-0 z-20 hidden w-(--spacing-nav-rail) border-r border-ce2e8f0 bg-cffffff pt-4 pl-[env(safe-area-inset-left)] sm:block lg:hidden"
    >
      <ul className="flex flex-col items-center gap-3">
        {items.map((item) => (
          <li key={item.href} className="w-full">
            <Link menu href={item.href} aria-current={isActive(pathname, item) ? "page" : undefined} className={cn(ITEM, "min-h-14 w-full")}>
              <Destination icon={item.icon ?? IconName.Dot} label={item.label} active={isActive(pathname, item)} />
            </Link>
          </li>
        ))}
        <li className="w-full">
          <button type="button" aria-haspopup="dialog" aria-expanded={moreOpen} onClick={onMore} disabled={!hydrated} className={cn(ITEM, "min-h-14 w-full disabled:opacity-60")}>
            <Destination icon={IconName.More} label={navigationContent.more} active={moreActive} />
          </button>
        </li>
      </ul>
    </nav>
  );
}
