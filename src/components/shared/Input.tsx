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
    <div className="flex flex-col gap-1.5">
      <label htmlFor={inputId} className="text-sm font-medium text-c334155">
        {label}
      </label>
      <div className="relative">
        <input
          id={inputId}
          type={isPassword && revealed ? "text" : type}
          aria-describedby={hint ? `${inputId}-hint` : undefined}
          className={cn(
            "h-11 w-full rounded-lg border border-ce2e8f0 bg-cffffff px-3 text-base text-c0f172a outline-none transition-colors placeholder:text-c94a3b8 focus:border-c0f766e focus:ring-2 focus:ring-cccfbf1 disabled:opacity-60",
            isPassword && "pr-16",
            className
          )}
          {...props}
        />
        {isPassword && (
          <button
            type="button"
            onClick={() => setRevealed((value) => !value)}
            className="absolute right-1 top-1/2 h-9 -translate-y-1/2 rounded-md px-3 text-sm text-c64748b hover:text-c0f172a"
          >
            {revealed ? sharedContent.hidePassword : sharedContent.showPassword}
          </button>
        )}
      </div>
      {hint && (
        <p id={`${inputId}-hint`} className="text-xs text-c64748b">
          {hint}
        </p>
      )}
    </div>
  );
}
