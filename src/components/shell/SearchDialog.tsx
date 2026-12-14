"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import Icon from "@/components/shared/Icon";
import SearchPanel from "@/components/shell/SearchPanel";
import { useHydrated } from "@/hooks/useHydrated";
import { searchContent } from "@/resources/search";
import { IconName } from "@/utils/enum";

// UI-M F on phones: a search icon in the header opens a full-screen search
// (a modal <dialog>: focus stays inside, Escape or Back closes it, and
// focus returns to the icon).
export default function SearchDialog() {
  const dialog = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const titleId = useId();
  const close = useCallback(() => setOpen(false), []);
  // Doc 10 §8: needs the scripts; disabled until they run.
  const hydrated = useHydrated();

  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    if (open && !element.open) {
      element.showModal();
      // showModal focuses the first control (Back); the field is what the
      // search is for.
      element.querySelector<HTMLInputElement>("input[type=search]")?.focus();
    }
    if (!open && element.open) element.close();
  }, [open]);

  // Choosing a result closes the search once the new page is showing.
  const opened = useRef(pathname);
  useEffect(() => {
    if (opened.current !== pathname) close();
    opened.current = pathname;
  }, [pathname, close]);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        disabled={!hydrated}
        aria-label={searchContent.open}
        aria-haspopup="dialog"
        className="grid size-12 shrink-0 place-items-center rounded-full text-c334155 hover:bg-cf1f5f9 disabled:opacity-60"
      >
        <Icon name={IconName.Search} className="size-6" />
      </button>
      <dialog
        ref={dialog}
        aria-labelledby={titleId}
        onClose={close}
        // Escape closes the search at once (a search field would otherwise
        // take the first press to clear itself).
        onKeyDown={(event) => {
          if (event.key !== "Escape") return;
          event.preventDefault();
          close();
        }}
        className="m-0 h-dvh max-h-none w-full max-w-none bg-cffffff p-0 text-c0f172a open:flex open:animate-[fade-in_200ms_var(--ease-standard)]"
      >
        {open && (
          <div className="flex min-h-0 w-full flex-1 flex-col gap-2 px-4 pt-[calc(env(safe-area-inset-top)+8px)] pb-[calc(env(safe-area-inset-bottom)+16px)]">
            <div className="flex items-center gap-2">
              <button type="button" onClick={close} aria-label={searchContent.close} className="grid size-12 shrink-0 place-items-center rounded-full text-c334155 hover:bg-cf1f5f9">
                <Icon name={IconName.Back} className="size-6" />
              </button>
              <h2 id={titleId} className="text-title-l font-inter-700">
                {searchContent.dialogTitle}
              </h2>
            </div>
            <SearchPanel inDialog onChoose={close} />
          </div>
        )}
      </dialog>
    </>
  );
}
