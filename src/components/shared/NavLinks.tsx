"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "@/components/shared/PageLink";
import { usePathname } from "next/navigation";
import Icon from "@/components/shared/Icon";
import { cn } from "@/lib/utils";
import { NavLinksProps } from "@/types/shared";
import { NavLayout, NavTheme } from "@/utils/enum";

const LINK_CLASSES: Record<NavLayout, Record<NavTheme, { base: string; idle: string; active: string }>> = {
  [NavLayout.Tabs]: {
    [NavTheme.Light]: {
      base: "inline-flex h-12 items-center border-b-2 px-3 text-c14",
      idle: "border-transparent font-inter-500 text-c5b6b80 hover:text-c0f172a",
      active: "border-c1a5c48 font-inter-600 text-c1a5c48 hover:text-c0f172a",
    },
    [NavTheme.Dark]: {
      base: "inline-flex h-12 items-center border-b-2 px-3 text-c14",
      idle: "border-transparent font-inter-500 text-ccbd5e1 hover:text-cffffff",
      active: "border-cffffff font-inter-600 text-cffffff hover:text-cffffff",
    },
  },
  [NavLayout.Sidebar]: {
    [NavTheme.Light]: {
      base: "flex h-11 items-center rounded-c12 px-3 text-c16",
      idle: "font-inter-500 text-c334155 hover:bg-cf1f5f9 hover:text-c0f172a",
      active: "bg-ce6f0ec font-inter-600 text-c1a5c48 hover:bg-ce6f0ec hover:text-c1a5c48",
    },
    [NavTheme.Dark]: {
      base: "flex h-11 items-center rounded-c12 px-3 text-c16",
      idle: "font-inter-500 text-ccbd5e1 hover:text-cffffff",
      active: "bg-c1a5c48 font-inter-600 text-cffffff hover:text-cffffff",
    },
  },
};

// Fades over the clipped edge of the tab row, in the header's own colour.
const FADE_FROM: Record<NavTheme, string> = {
  [NavTheme.Light]: "from-cffffff",
  [NavTheme.Dark]: "from-c0f172a",
};

// The menu: the page you're on is marked (aria-current) as well as coloured.
// As tabs (phones), the row scrolls sideways: a fade shows there is more,
// and the current tab is scrolled into view.
export default function NavLinks({ items, layout, theme = NavTheme.Light }: NavLinksProps) {
  const pathname = usePathname();
  const classes = LINK_CLASSES[layout][theme];
  const isTabs = layout === NavLayout.Tabs;
  const list = useRef<HTMLUListElement>(null);
  const [more, setMore] = useState({ left: false, right: false });

  const measure = useCallback(() => {
    const row = list.current;
    if (!row) return;
    const left = row.scrollLeft > 1;
    const right = row.scrollLeft + row.clientWidth < row.scrollWidth - 1;
    setMore((was) => (was.left === left && was.right === right ? was : { left, right }));
  }, []);

  useEffect(() => {
    const row = list.current;
    if (!isTabs || !row) return;
    const current = row.querySelector<HTMLElement>('[aria-current="page"]');
    if (current) {
      const target = current.offsetLeft - (row.clientWidth - current.offsetWidth) / 2;
      row.scrollLeft = Math.max(0, target);
    }
    measure();
  }, [isTabs, pathname, measure]);

  useEffect(() => {
    if (!isTabs) return;
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [isTabs, measure]);

  const fadeFrom = FADE_FROM[theme];
  const menu = (
    <ul
      ref={list}
      onScroll={isTabs ? measure : undefined}
      className={cn(isTabs ? "flex gap-1 overflow-x-auto px-2 whitespace-nowrap [scrollbar-width:none]" : "flex flex-col gap-1")}
    >
      {items.map((item) => {
        // A section stays marked on its sub-pages (an estate under Estates).
        const active = pathname === item.href || (!item.exact && pathname.startsWith(`${item.href}/`));
        return (
          <li key={item.href} className="shrink-0">
            <Link menu href={item.href} aria-current={active ? "page" : undefined} className={cn(classes.base, active ? classes.active : classes.idle)}>
              {/* The sidebar shows each item's icon; phone tabs stay words only. */}
              {!isTabs && item.icon && <Icon name={item.icon} className={cn("mr-3", active ? "text-c1a5c48" : "text-c5b6b80")} />}
              {item.label}
            </Link>
          </li>
        );
      })}
    </ul>
  );

  if (!isTabs) return menu;
  return (
    <div className="relative">
      {menu}
      <span
        aria-hidden
        data-testid="tabs-fade-left"
        className={cn("pointer-events-none absolute inset-y-0 left-0 w-8 bg-linear-to-r to-transparent transition-opacity", fadeFrom, more.left ? "opacity-100" : "opacity-0")}
      />
      <span
        aria-hidden
        data-testid="tabs-fade-right"
        className={cn("pointer-events-none absolute inset-y-0 right-0 w-10 bg-linear-to-l to-transparent transition-opacity", fadeFrom, more.right ? "opacity-100" : "opacity-0")}
      />
    </div>
  );
}
