"use client";

import { useState } from "react";
import { openedLater } from "@/components/shared/openedLater";
import { buyersContent } from "@/resources/buyers";
import { TimelineComposerProps } from "@/types/buyer";
import { cn } from "@/lib/utils";
import { ComposerKind } from "@/utils/enum";

// The two forms' scripts come when one is opened (18 Part A3).
const ComposerForm = openedLater(() => import("@/components/buyers/ComposerForm"));

// Add a staff-only note, or log a call made or taken on a phone, to the
// buyer's timeline. Closed until the rep chooses one.
export default function TimelineComposer({ buyerId, onLogged, onNote, noteBack }: TimelineComposerProps) {
  const [open, setOpen] = useState<ComposerKind | null>(null);
  // The call time starts at the moment the form opens, in the company's zone.
  const [openedAt, setOpenedAt] = useState("");

  // A refused note comes back into the box, with why (set while rendering,
  // React's pattern for state that follows a prop).
  const [shownBack, setShownBack] = useState(0);
  if (noteBack && noteBack.at !== shownBack) {
    setShownBack(noteBack.at);
    setOpen(ComposerKind.Note);
  }

  const choose = (next: ComposerKind) => {
    setOpenedAt(new Date().toISOString());
    setOpen((current) => (current === next ? null : next));
  };

  const tab = (value: ComposerKind, label: string) => (
    <button
      type="button"
      aria-expanded={open === value}
      onClick={() => choose(value)}
      className={cn(
        "inline-flex h-11 items-center rounded-full border px-4 text-c14 font-inter-600 transition-colors",
        open === value ? "border-c1a5c48 bg-c1a5c48 text-cffffff" : "border-ce2e8f0 bg-cffffff text-c334155 hover:border-c7c8ba1"
      )}
    >
      {label}
    </button>
  );

  return (
    <div className="flex flex-col gap-4">
      <div role="group" aria-label={buyersContent.addToTimeline} className="flex flex-wrap items-center gap-2">
        <span className="mr-1 text-c14 font-inter-500 text-c5b6b80">{buyersContent.addToTimeline}</span>
        {tab(ComposerKind.Note, buyersContent.addNote)}
        {tab(ComposerKind.Call, buyersContent.logCall)}
      </div>
      {open && (
        <ComposerForm
          key={open === ComposerKind.Note ? `note-${noteBack?.at ?? 0}` : "call"}
          kind={open}
          buyerId={buyerId}
          openedAt={openedAt}
          onClose={() => setOpen(null)}
          onLogged={onLogged}
          onNote={onNote}
          noteBack={noteBack}
        />
      )}
    </div>
  );
}
