"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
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

// UI-M: the screen's one main action on a phone, as an extended floating
// action button (Material 3: 56 px high, large corners, 16 px from the edge),
// above the navigation bar. From 640 px up the same action is a normal button
// in the page header, so this renders nothing there.
// - A spacer at the end of the page keeps the last list item clear of it.
// - It steps aside (fades and leaves the tab order) while it would cover a
//   form field or button, and while someone is typing.
export default function Fab({ label, icon, href }: FabProps) {
  const button = useRef<HTMLAnchorElement>(null);
  const [covering, setCovering] = useState(false);
  const [phone, setPhone] = useState(false);
  useBottomChrome("fab", phone);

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
      <div aria-hidden className="h-24 sm:hidden" />
      <Link
        ref={button}
        href={href}
        data-testid="fab"
        aria-hidden={covering || undefined}
        tabIndex={covering ? -1 : undefined}
        className={cn(
          "fixed right-4 bottom-[calc(var(--spacing-nav-bar)+env(safe-area-inset-bottom)+16px)] z-30 inline-flex h-(--spacing-fab) items-center gap-3 rounded-c16 bg-c1a5c48 pr-5 pl-4 text-label-l font-inter-600 text-cffffff shadow-raised transition-[opacity,transform] duration-150 ease-(--ease-standard) hover:bg-c134636 sm:hidden",
          covering && "pointer-events-none translate-y-2 opacity-0"
        )}
      >
        <Icon name={icon} className="size-6" />
        {label}
      </Link>
    </>
  );
}
