"use client";

import { useEffect, useRef, useState } from "react";
import Link from "@/components/shared/PageLink";
import Icon from "@/components/shared/Icon";
import { useBottomChrome } from "@/components/shell/SnackbarProvider";
import { cn } from "@/lib/utils";
import { FabProps } from "@/types/shared";

// What the FAB must never sit on: a form's fields and buttons. (A list's last
// row is kept clear by the spacer below.)
const AVOID = "main form :is(input, select, textarea, button), main [data-fab-avoid]";
// Typing opens the phone's keyboard; a select or a checkbox doesn't.
const FIELDS = "input:not([type=checkbox], [type=radio], [type=button], [type=submit], [type=range]), textarea";

const overlaps = (a: DOMRect, b: DOMRect) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;

// How far (px) the page must move before the FAB changes shape, so a
// small wobble of the finger doesn't make it flicker.
const SCROLL_STEP = 8;

// UI-M: the screen's one main action on a phone, as an extended floating
// action button (Material 3: 56 px high, large corners, 16 px from the edge),
// above the navigation bar. From 640 px up the same action is a normal button
// in the page header, so this renders nothing there.
// - Material 3 behaviour: extended (icon and label) at the top of the page;
//   it collapses to the icon alone while the user scrolls down and extends
//   again when they scroll up or reach the top. Its accessible name is the
//   label either way.
// - A spacer at the end of the page lets the last content scroll clear of it
//   and of the navigation bar.
// - It steps aside (fades and leaves the tab order) while it would cover a
//   form field or button, and while someone is typing.
export default function Fab({ label, icon, href }: FabProps) {
  const button = useRef<HTMLAnchorElement>(null);
  const [covering, setCovering] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [phone, setPhone] = useState(false);
  useBottomChrome("fab", phone);

  useEffect(() => {
    if (!phone) return;
    let last = window.scrollY;
    const onScroll = () => {
      const y = window.scrollY;
      if (y <= SCROLL_STEP) setCollapsed(false);
      else if (y - last > SCROLL_STEP) setCollapsed(true);
      else if (last - y > SCROLL_STEP) setCollapsed(false);
      else return;
      last = y;
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [phone]);

  useEffect(() => {
    const query = window.matchMedia("(max-width: 639.98px)");
    const update = () => setPhone(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    if (!phone) return;
    let frame = 0;
    const check = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const fab = button.current?.getBoundingClientRect();
        if (!fab) return;
        const typing = document.activeElement instanceof HTMLElement && document.activeElement.matches(FIELDS);
        const under = Array.from(document.querySelectorAll<HTMLElement>(AVOID)).some((element) => {
          const box = element.getBoundingClientRect();
          return box.width > 0 && box.height > 0 && overlaps(fab, box);
        });
        setCovering(typing || under);
      });
    };
    check();
    const observer = new MutationObserver(check);
    observer.observe(document.body, { childList: true, subtree: true });
    window.addEventListener("scroll", check, { passive: true });
    window.addEventListener("resize", check);
    document.addEventListener("focusin", check);
    document.addEventListener("focusout", check);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      window.removeEventListener("scroll", check);
      window.removeEventListener("resize", check);
      document.removeEventListener("focusin", check);
      document.removeEventListener("focusout", check);
    };
  }, [phone]);

  return (
    <>
      {/* Room for the FAB (56 px + 16 px) and a gap, so the last content scrolls clear of it. */}
      <div aria-hidden className="h-24 sm:hidden" />
      <Link
        ref={button}
        href={href}
        data-testid="fab"
        data-collapsed={collapsed || undefined}
        aria-label={label}
        aria-hidden={covering || undefined}
        tabIndex={covering ? -1 : undefined}
        className={cn(
          "fixed right-4 bottom-[calc(var(--spacing-nav-bar)+env(safe-area-inset-bottom)+16px)] z-30 inline-flex h-(--spacing-fab) min-w-(--spacing-fab) items-center justify-center rounded-c16 bg-c1a5c48 text-label-l font-inter-600 text-cffffff shadow-raised transition-[opacity,transform,padding] duration-200 ease-(--ease-standard) hover:bg-c134636 sm:hidden",
          collapsed ? "px-4" : "pr-5 pl-4",
          covering && "pointer-events-none translate-y-2 opacity-0"
        )}
      >
        <Icon name={icon} className="size-6 shrink-0" />
        {/* The label folds away (Material 3 extended FAB) but the link keeps its name. */}
        <span
          aria-hidden
          className={cn(
            "overflow-hidden whitespace-nowrap transition-[max-width,opacity,margin] duration-200 ease-(--ease-standard)",
            collapsed ? "ml-0 max-w-0 opacity-0" : "ml-3 max-w-60 opacity-100"
          )}
        >
          {label}
        </span>
      </Link>
    </>
  );
}
