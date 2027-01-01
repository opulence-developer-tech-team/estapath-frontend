"use client";

import { cn } from "@/lib/utils";
import { ChoiceButtonsProps } from "@/types/shared";

// A few choices side by side, one chosen. Real radio buttons underneath, so
// the arrow keys and a screen reader work as people expect.
export default function ChoiceButtons<Value extends string>({ label, labelHidden, name, value, options, onChange }: ChoiceButtonsProps<Value>) {
  return (
    <fieldset className="flex min-w-0 flex-col">
      <legend className={cn(labelHidden ? "sr-only" : "mb-2 text-c14 font-inter-500 text-c0f172a")}>{label}</legend>
      <div className={cn("grid gap-2", options.length === 2 ? "grid-cols-2" : "sm:grid-flow-col sm:auto-cols-fr")}>
        {options.map((option) => (
          <label
            key={option.value}
            className={cn(
              "flex min-h-12 cursor-pointer items-center rounded-c12 border px-4 py-2 text-c14 font-inter-600 has-focus-visible:ring-4 has-focus-visible:ring-ce6f0ec",
              value === option.value ? "border-c1a5c48 bg-ce6f0ec text-c1a5c48" : "border-c7c8ba1 bg-cffffff text-c334155"
            )}
          >
            <input type="radio" name={name} value={option.value} checked={value === option.value} onChange={() => onChange(option.value)} className="sr-only" />
            <span className="min-w-0 break-words">{option.label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
