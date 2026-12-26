"use client";

import { useEffect, useId, useRef } from "react";
import Icon from "@/components/shared/Icon";
import { sharedContent } from "@/resources/shared";
import { SheetProps } from "@/types/today";
import { IconName } from "@/utils/enum";
import { cn } from "@/lib/utils";

// A modal bottom sheet on a phone and a dialog in the middle from 640 px,
// built on <dialog> like the More sheet: focus stays inside, Escape or a tap
// outside closes it, and focus goes back to the button that opened it.
export default function Sheet({ title, open, onClose, children }: SheetProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    if (open && !element.open) element.showModal();
    if (!open && element.open) element.close();
  }, [open]);

  return (
    <dialog
      ref={dialog}
      aria-labelledby={titleId}
      onClose={onClose}
      onClick={(event) => event.target === dialog.current && onClose()}
      className={cn(
        "m-0 mt-auto max-h-[90dvh] w-full max-w-none overflow-y-auto rounded-t-c28 bg-cffffff p-0 text-c0f172a shadow-raised backdrop:bg-c0f172a/40",
        "open:animate-[sheet-in_250ms_var(--ease-emphasized-decelerate)] backdrop:open:animate-[fade-in_250ms_var(--ease-standard)]",
        "sm:m-auto sm:max-w-lg sm:rounded-c16"
      )}
    >
      {open && (
        <div className="flex flex-col gap-4 px-4 pt-2 pb-[calc(env(safe-area-inset-bottom)+16px)] sm:p-6">
          <span aria-hidden className="mx-auto block h-1 w-8 rounded-full bg-c7c8ba1 sm:hidden" />
          <div className="flex items-center justify-between gap-3">
            <h2 id={titleId} className="min-w-0 text-c18 font-inter-700 wrap-break-word">
              {title}
            </h2>
            <button type="button" onClick={onClose} className="grid size-12 shrink-0 place-items-center rounded-full text-c334155 hover:bg-cf1f5f9" aria-label={sharedContent.close}>
              <Icon name={IconName.Cross} className="size-6" />
            </button>
          </div>
          {children}
        </div>
      )}
    </dialog>
  );
}
