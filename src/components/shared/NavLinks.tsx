"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { NavLinksProps } from "@/types/shared";
import { NavLayout, NavTheme } from "@/utils/enum";

const LINK_CLASSES: Record<NavLayout, Record<NavTheme, { base: string; active: string }>> = {
  [NavLayout.Tabs]: {
    [NavTheme.Light]: {
      base: "inline-flex h-12 items-center border-b-2 border-transparent px-3 text-c14 font-inter-500 text-c55625c hover:text-c13201b",
      active: "border-c1a5c48 font-inter-600 text-c1a5c48",
    },
    [NavTheme.Dark]: {
      base: "inline-flex h-12 items-center border-b-2 border-transparent px-3 text-c14 font-inter-500 text-cb9cdc4 hover:text-cffffff",
      active: "border-ca24b0b font-inter-600 text-cffffff",
    },
  },
  [NavLayout.Sidebar]: {
    [NavTheme.Light]: {
      base: "flex h-11 items-center rounded-c12 px-3 text-c16 font-inter-500 text-c33413b hover:bg-ce7ece9 hover:text-c13201b",
      active: "bg-ce6f0ec font-inter-600 text-c1a5c48 hover:bg-ce6f0ec hover:text-c1a5c48",
    },
    [NavTheme.Dark]: {
      base: "flex h-11 items-center rounded-c12 px-3 text-c16 font-inter-500 text-cb9cdc4 hover:text-cffffff",
      active: "bg-c1a5c48 font-inter-600 text-cffffff",
    },
  },
};

// The menu: the page you're on is marked (aria-current) as well as coloured.
export default function NavLinks({ items, layout, theme = NavTheme.Light }: NavLinksProps) {
  const pathname = usePathname();
  const classes = LINK_CLASSES[layout][theme];

  return (
    <ul className={cn(layout === NavLayout.Tabs ? "flex gap-1 overflow-x-auto px-2 whitespace-nowrap [scrollbar-width:none]" : "flex flex-col gap-1")}>
      {items.map((item) => {
        const active = pathname === item.href;
        return (
          <li key={item.href} className="shrink-0">
            <Link href={item.href} aria-current={active ? "page" : undefined} className={cn(classes.base, active && classes.active)}>
              {item.label}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
