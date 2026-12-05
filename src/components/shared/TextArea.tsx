import { useId } from "react";
import { cn } from "@/lib/utils";
import { TextAreaProps } from "@/types/shared";

// A labelled multi-line field, styled like Input.
export default function TextArea({ label, hint, className, id, ...props }: TextAreaProps) {
  const generatedId = useId();
  const fieldId = id ?? generatedId;

  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={fieldId} className="text-c14 font-inter-500 text-c0f172a">
        {label}
      </label>
      <textarea
        id={fieldId}
        aria-describedby={hint ? `${fieldId}-hint` : undefined}
        className={cn(
          "min-h-24 w-full rounded-c12 border border-c7c8ba1 bg-cffffff px-4 py-3 text-c16 text-c0f172a outline-none transition-colors placeholder:text-c5b6b80 focus:border-c1a5c48 focus:ring-4 focus:ring-ce6f0ec focus-visible:outline-none disabled:bg-cf8fafc",
          className
        )}
        {...props}
      />
      {hint && (
        <p id={`${fieldId}-hint`} className="text-c14 text-c5b6b80">
          {hint}
        </p>
      )}
    </div>
  );
}
