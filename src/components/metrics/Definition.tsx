"use client";

import { useState } from "react";
import Icon from "@/components/shared/Icon";
import Sheet from "@/components/shared/Sheet";
import { useHydrated } from "@/hooks/useHydrated";
import { METRICS, metricsContent } from "@/resources/metrics";
import { DefinitionProps } from "@/types/metrics";
import { IconName } from "@/utils/enum";

// What a figure means, one tap away (16 §11.4). The button is named after it.
export default function Definition({ metric }: DefinitionProps) {
  const [open, setOpen] = useState(false);
  const hydrated = useHydrated();
  const { label, definition } = METRICS[metric];
  return (
    <>
      <button
        type="button"
        disabled={!hydrated}
        onClick={() => setOpen(true)}
        aria-label={metricsContent.whatIs(label)}
        className="-my-3 -mr-3 grid size-12 shrink-0 place-items-center rounded-full text-c5b6b80 hover:bg-cf1f5f9 hover:text-c0f172a"
      >
        <Icon name={IconName.Info} />
      </button>
      <Sheet title={label} open={open} onClose={() => setOpen(false)}>
        <div className="flex flex-col gap-3 text-c16 text-c334155">
          {definition.map((line) => (
            <p key={line}>{line}</p>
          ))}
        </div>
      </Sheet>
    </>
  );
}
