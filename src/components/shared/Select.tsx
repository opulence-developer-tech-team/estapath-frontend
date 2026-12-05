import { useId } from "react";
import { cn } from "@/lib/utils";
import { SelectProps } from "@/types/shared";

export default function Select({ label, options, className, id, ...props }: SelectProps) {
  const generatedId = useId();
  const selectId = id ?? generatedId;

  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={selectId} className="text-c14 font-inter-500 text-c0f172a">
        {label}
      </label>
      <select
        id={selectId}
        className={cn(
          "h-12 w-full rounded-c12 border border-c7c8ba1 bg-cffffff px-4 text-c16 text-c0f172a outline-none focus:border-c1a5c48 focus:ring-4 focus:ring-ce6f0ec focus-visible:outline-none disabled:bg-cf8fafc",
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
