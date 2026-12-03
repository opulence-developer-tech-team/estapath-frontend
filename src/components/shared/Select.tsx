import { useId } from "react";
import { cn } from "@/lib/utils";
import { SelectProps } from "@/types/shared";

export default function Select({ label, options, className, id, ...props }: SelectProps) {
  const generatedId = useId();
  const selectId = id ?? generatedId;

  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={selectId} className="text-sm font-medium text-c334155">
        {label}
      </label>
      <select
        id={selectId}
        className={cn(
          "h-11 w-full rounded-lg border border-ce2e8f0 bg-cffffff px-3 text-base text-c0f172a outline-none focus:border-c0f766e focus:ring-2 focus:ring-cccfbf1",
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
    </div>
  );
}
