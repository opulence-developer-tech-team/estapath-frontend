"use client";

import { useId, useState } from "react";
import Icon from "@/components/shared/Icon";
import { cn } from "@/lib/utils";
import { MoreFieldsProps } from "@/types/shared";
import { IconName } from "@/utils/enum";

// Fields most people can leave alone, behind one button. They stay in the
// form while folded, so what was typed in them is still sent.
export default function MoreFields({ label, startOpen = false, children }: MoreFieldsProps) {
  const id = useId();
  const [open, setOpen] = useState(startOpen);
  return (
    <div className="flex flex-col gap-3">
      <button type="button" aria-expanded={open} aria-controls={id} onClick={() => setOpen(!open)} className="inline-flex min-h-12 items-center gap-2 self-start text-left text-c14 font-inter-600 text-c1a5c48">
        <Icon name={IconName.ChevronDown} className={cn("size-5 shrink-0", open && "rotate-180")} />
        <span className="underline underline-offset-4">{label}</span>
      </button>
      <div id={id} hidden={!open} className={cn(open && "flex flex-col gap-5")}>
        {children}
      </div>
    </div>
  );
}
