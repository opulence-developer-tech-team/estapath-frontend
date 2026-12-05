"use client";

import { useId, useState } from "react";
import { cn } from "@/lib/utils";
import { InputProps } from "@/types/shared";
import { sharedContent } from "@/resources/shared";

// A labelled field. Password fields get a show/hide toggle.
export default function Input({ label, hint, className, type = "text", id, ...props }: InputProps) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const [revealed, setRevealed] = useState(false);
  const isPassword = type === "password";

  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={inputId} className="text-c14 font-inter-500 text-c0f172a">
        {label}
      </label>
      <div className="relative">
        {/* focus-within too: a date field's calendar button takes focus
            inside the input, where :focus no longer matches (P3-S7). */}
        <input
          id={inputId}
          type={isPassword && revealed ? "text" : type}
          aria-describedby={hint ? `${inputId}-hint` : undefined}
          className={cn(
            "h-12 w-full rounded-c12 border border-c7c8ba1 bg-cffffff px-4 text-c16 text-c0f172a outline-none transition-colors placeholder:text-c5b6b80 focus:border-c1a5c48 focus:ring-4 focus:ring-ce6f0ec focus-within:border-c1a5c48 focus-within:ring-4 focus-within:ring-ce6f0ec focus-visible:outline-none disabled:bg-cf8fafc disabled:text-c5b6b80",
            isPassword && "pr-20",
            className
          )}
          {...props}
        />
        {isPassword && (
          <button
            type="button"
            onClick={() => setRevealed((value) => !value)}
            className="absolute right-1.5 top-1/2 h-10 -translate-y-1/2 rounded-c10 px-3 text-c14 font-inter-500 text-c1a5c48 hover:bg-ce6f0ec"
          >
            {revealed ? sharedContent.hidePassword : sharedContent.showPassword}
          </button>
        )}
      </div>
      {hint && (
        <p id={`${inputId}-hint`} className="text-c14 text-c5b6b80">
          {hint}
        </p>
      )}
    </div>
  );
}
