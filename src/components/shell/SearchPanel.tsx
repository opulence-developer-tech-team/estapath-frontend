"use client";

import { KeyboardEvent, useId, useRef, useState } from "react";
import CouldNotOpen from "@/components/shared/CouldNotOpen";
import Icon from "@/components/shared/Icon";
import { useHydrated } from "@/hooks/useHydrated";
import { useOpenedLater } from "@/hooks/useOpenedLater";
import { laterPart } from "@/lib/laterPart";
import { cn } from "@/lib/utils";
import { SEARCH_MAX_LENGTH, SEARCH_MIN_LENGTH } from "@/constants/search";
import { searchContent } from "@/resources/search";
import { SearchFoundProps, SearchPanelProps } from "@/types/search";
import { IconName } from "@/utils/enum";

const found = laterPart(() => import("@/components/shell/SearchFound"));

// The results, whose scripts come with the first use. The field is already
// there: what is typed meanwhile is kept, and searched for once they are.
const Found = (props: SearchFoundProps) => {
  const { Part, failed, retry } = useOpenedLater(found);
  if (Part) return <Part {...props} />;
  if (failed) return <CouldNotOpen onRetry={retry} />;
  const text = props.text.length >= SEARCH_MIN_LENGTH ? searchContent.searching : props.text ? searchContent.tooShort : searchContent.hint;
  return <p className="px-4 py-3 text-body-m text-c5b6b80">{text}</p>;
};

// UI-M F: one search for buyers, sales, payments and receipts. Down arrow
// moves from the field into the results, up and down move between them,
// Escape goes back to the field.
export default function SearchPanel({ onChoose, inDialog }: SearchPanelProps) {
  const [q, setQ] = useState("");
  // Doc 10 §8: the frame arrives before the scripts; typing then would be lost.
  const hydrated = useHydrated();
  const [open, setOpen] = useState(false);
  // Its results are asked for from the first time the field is used.
  const [used, setUsed] = useState(Boolean(inDialog));
  const root = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLInputElement>(null);
  const listId = useId();
  const text = q.trim();

  const links = () => Array.from(root.current?.querySelectorAll<HTMLAnchorElement>("[data-search-result]") ?? []);
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const items = links();
    const index = items.indexOf(document.activeElement as HTMLAnchorElement);
    if (event.key === "ArrowDown" && items.length) {
      event.preventDefault();
      items[Math.min(index + 1, items.length - 1)].focus();
    } else if (event.key === "ArrowUp" && index >= 0) {
      event.preventDefault();
      if (index === 0) field.current?.focus();
      else items[index - 1].focus();
    } else if (event.key === "Escape" && !inDialog) {
      // In the dialog, Escape closes the dialog itself.
      if (index >= 0) field.current?.focus();
      else setOpen(false);
    }
  };

  const choose = () => {
    setOpen(false);
    setQ("");
    onChoose?.();
  };

  const showPanel = inDialog || (open && text.length > 0);

  return (
    <div
      ref={root}
      role="search"
      onKeyDown={onKeyDown}
      onFocus={() => {
        setOpen(true);
        setUsed(true);
      }}
      onBlur={(event) => !root.current?.contains(event.relatedTarget as Node) && setOpen(false)}
      className={cn("relative", inDialog && "flex min-h-0 flex-1 flex-col")}
    >
      <label className="relative block">
        <span className="sr-only">{searchContent.label}</span>
        <Icon name={IconName.Search} className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-c5b6b80" />
        <input
          ref={field}
          type="search"
          value={q}
          onChange={(event) => setQ(event.target.value)}
          maxLength={SEARCH_MAX_LENGTH}
          placeholder={searchContent.placeholder}
          aria-controls={listId}
          autoComplete="off"
          enterKeyHint="search"
          disabled={!hydrated}
          className="h-12 w-full rounded-full border border-ce2e8f0 bg-cf8fafc pr-4 pl-12 text-body-l text-c0f172a outline-none transition-colors placeholder:text-c5b6b80 focus:border-c1a5c48 focus:bg-cffffff focus:ring-4 focus:ring-ce6f0ec"
        />
      </label>
      <div
        id={listId}
        hidden={!showPanel}
        className={cn(
          "flex flex-col gap-1 overflow-y-auto",
          inDialog ? "min-h-0 flex-1 pt-4" : "absolute top-full right-0 left-0 z-40 mt-2 max-h-[70dvh] rounded-c16 border border-ce2e8f0 bg-cffffff p-2 shadow-raised"
        )}
      >
        {used && <Found text={text} onChoose={choose} />}
      </div>
    </div>
  );
}
