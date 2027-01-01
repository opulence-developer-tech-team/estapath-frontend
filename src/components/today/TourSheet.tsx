"use client";

import { useEffect, useId, useRef, useState } from "react";
import { useSelector } from "react-redux";
import TourPicture from "@/components/today/TourPicture";
import Button from "@/components/shared/Button";
import { cn } from "@/lib/utils";
import { TOUR_WORDS, tourContent } from "@/resources/tour";
import { RootState } from "@/store/redux";
import { TourSheetProps } from "@/types/today";
import { ButtonVariant } from "@/utils/enum";
import { tourCards } from "@/utils/tour";

// Three or four cards over Today (doc 19 §C): a bottom sheet on a phone, a
// dialog from 640 px. Skip, Escape and Start all end it; a tap beside it
// doesn't, so nobody loses it by accident.
export default function TourSheet({ onClose }: TourSheetProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const titleId = useId();
  const { user, organization } = useSelector((state: RootState) => state.auth);
  const [at, setAt] = useState(0);
  const cards = tourCards(user?.permissions ?? []);
  const card = cards[at];

  useEffect(() => {
    if (!dialog.current?.open) dialog.current?.showModal();
  }, []);
  // Each card is read out from its title.
  useEffect(() => heading.current?.focus(), [at]);

  return (
    <dialog
      ref={dialog}
      aria-labelledby={titleId}
      onClose={onClose}
      className={cn(
        "m-0 mt-auto max-h-[90dvh] w-full max-w-none overflow-y-auto rounded-t-c28 bg-cf8fafc p-0 text-c0f172a shadow-raised backdrop:bg-c0f172a/40",
        "open:animate-[sheet-in_250ms_var(--ease-emphasized-decelerate)] backdrop:open:animate-[fade-in_250ms_var(--ease-standard)]",
        "sm:m-auto sm:max-w-md sm:rounded-c16"
      )}
    >
      <div className="flex flex-col gap-4 px-4 pt-4 pb-[calc(env(safe-area-inset-bottom)+16px)] sm:p-6">
        <div className="flex items-center justify-between">
          <p className="text-c14 font-inter-600 text-c5b6b80">{tourContent.step(at + 1, cards.length)}</p>
          <button type="button" onClick={onClose} className="inline-flex min-h-12 items-center px-1 text-c14 font-inter-600 text-c1a5c48 underline underline-offset-4">
            {tourContent.skip}
          </button>
        </div>
        <TourPicture card={card} currency={organization?.currency ?? ""} locale={organization?.locale} />
        <div>
          <h2 ref={heading} id={titleId} tabIndex={-1} className="text-c20 font-inter-700 outline-none focus-visible:outline-none">
            {TOUR_WORDS[card].title}
          </h2>
          <p className="mt-2 text-c16 text-c334155">{TOUR_WORDS[card].text}</p>
        </div>
        <p aria-hidden className="flex justify-center gap-2">
          {cards.map((one) => (
            <span key={one} className={cn("size-2 rounded-full", one === card ? "bg-c1a5c48" : "bg-ccbd5e1")} />
          ))}
        </p>
        <div className="grid grid-cols-2 gap-3">
          {at > 0 && (
            <Button variant={ButtonVariant.Secondary} onClick={() => setAt(at - 1)}>
              {tourContent.back}
            </Button>
          )}
          <Button onClick={() => (at + 1 < cards.length ? setAt(at + 1) : onClose())} className="col-start-2">
            {at + 1 < cards.length ? tourContent.next : tourContent.start}
          </Button>
        </div>
      </div>
    </dialog>
  );
}
