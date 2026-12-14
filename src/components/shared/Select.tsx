import { useId } from "react";
import Icon from "@/components/shared/Icon";
import { cn } from "@/lib/utils";
import { SelectProps } from "@/types/shared";
import { IconName } from "@/utils/enum";

// Every dropdown (A4, 14 December 2026): the browser's own arrow is replaced
// by ours, 16 px from the right edge, and the text stops 48 px from the edge,
// so the arrow always has 12 px to its right and the text never runs into it.
export default function Select({ label, options, className, id, ...props }: SelectProps) {
  const generatedId = useId();
  const selectId = id ?? generatedId;

  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={selectId} className="text-c14 font-inter-500 text-c0f172a">
        {label}
      </label>
      <div className="relative">
        <select
          id={selectId}
          className={cn(
            "h-12 w-full appearance-none rounded-c12 border border-c7c8ba1 bg-cffffff pl-4 pr-12 text-c16 text-c0f172a outline-none focus:border-c1a5c48 focus:ring-4 focus:ring-ce6f0ec focus-visible:outline-none disabled:bg-cf8fafc",
            className
          )}
          {...props}
        >
          {options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
        <Icon name={IconName.ChevronDown} className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-c5b6b80" />
      </div>
    </div>
  );
}
