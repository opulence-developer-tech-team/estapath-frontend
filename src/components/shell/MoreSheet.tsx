"use client";

import { useEffect, useId, useRef } from "react";
import Link from "@/components/shared/PageLink";
import { usePathname } from "next/navigation";
import Icon from "@/components/shared/Icon";
import { isActive } from "@/components/shell/PrimaryNav";
import { cn } from "@/lib/utils";
import { sharedContent } from "@/resources/shared";
import { navigationContent } from "@/resources/navigation";
import { MoreSheetProps } from "@/types/shared";
import { IconName } from "@/utils/enum";

const ROW = "flex min-h-14 w-full items-center gap-4 rounded-c12 px-4 text-body-l transition-colors duration-150";

// UI-M "More": every page that isn't in the navigation bar, then Sign out.
// A modal bottom sheet on a phone and a side sheet beside the rail on a
// tablet, built on <dialog>: focus stays inside, Escape or a tap outside
// closes it, and focus goes back to More.
export default function MoreSheet({ sections, open, onClose, onSignOut, isSigningOut }: MoreSheetProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const pathname = usePathname();
  const titleId = useId();

  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    if (open && !element.open) element.showModal();
    if (!open && element.open) element.close();
  }, [open]);

  // Choosing a page closes the sheet once the new page is showing.
  const opened = useRef(pathname);
  useEffect(() => {
    if (opened.current !== pathname) onClose();
    opened.current = pathname;
  }, [pathname, onClose]);

  return (
    <dialog
      ref={dialog}
      aria-labelledby={titleId}
      onClose={onClose}
      onClick={(event) => event.target === dialog.current && onClose()}
      className={cn(
        "m-0 mt-auto max-h-[85dvh] w-full max-w-none overflow-y-auto rounded-t-c28 bg-cffffff p-0 text-c0f172a shadow-raised backdrop:bg-c0f172a/40",
        "open:animate-[sheet-in_250ms_var(--ease-emphasized-decelerate)] backdrop:open:animate-[fade-in_250ms_var(--ease-standard)]",
        "sm:mt-0 sm:ml-(--spacing-nav-rail) sm:h-dvh sm:max-h-none sm:w-80 sm:rounded-none sm:rounded-r-c16"
      )}
    >
      <div className="flex flex-col gap-2 px-4 pt-2 pb-[calc(env(safe-area-inset-bottom)+16px)] sm:pt-4">
        {/* The drag handle is a picture of a sheet, not a control. */}
        <span aria-hidden className="mx-auto mb-2 block h-1 w-8 rounded-full bg-c7c8ba1 sm:hidden" />
        <div className="flex items-center justify-between px-4">
          <h2 id={titleId} className="text-title-l font-inter-700">
            {navigationContent.moreTitle}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="grid size-12 place-items-center rounded-full text-c334155 hover:bg-cf1f5f9"
            aria-label={navigationContent.close}
          >
            <Icon name={IconName.Cross} className="size-6" />
          </button>
        </div>
        {sections.map((section, index) => (
          <section key={section.title ?? index} aria-label={section.title} className={cn(index > 0 && "border-t border-cf1f5f9 pt-2")}>
            {section.title && <h3 className="px-4 pt-2 pb-1 text-label-l font-inter-600 text-c5b6b80">{section.title}</h3>}
            <ul className="flex flex-col">
              {section.items.map((item) => {
                const active = isActive(pathname, item);
                return (
                  <li key={item.href}>
                    <Link
                      menu
                      href={item.href}
                      aria-current={active ? "page" : undefined}
                      // The page already showing: the address won't change,
                      // so close here rather than waiting for it.
                      onClick={() => item.href === pathname && onClose()}
                      className={cn(ROW, active ? "bg-ce6f0ec font-inter-600 text-c1a5c48" : "font-inter-500 text-c0f172a hover:bg-cf1f5f9")}
                    >
                      <Icon name={item.icon ?? IconName.Dot} className={cn("size-6", active ? "text-c1a5c48" : "text-c5b6b80")} />
                      {item.label}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
        <div className="border-t border-cf1f5f9 pt-2">
          <button type="button" disabled={isSigningOut} onClick={onSignOut} className={cn(ROW, "font-inter-600 text-cb42318 hover:bg-cfdeceb disabled:opacity-60")}>
            <Icon name={IconName.SignOut} className="size-6" />
            {sharedContent.signOut}
          </button>
        </div>
      </div>
    </dialog>
  );
}
