"use client";

import { cn } from "@/lib/utils";
import { ButtonProps } from "@/types/shared";
import { ButtonVariant } from "@/utils/enum";
import { sharedContent } from "@/resources/shared";
import { useHydrated } from "@/hooks/useHydrated";

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  [ButtonVariant.Primary]: "bg-c0f766e text-cffffff hover:bg-c115e59",
  [ButtonVariant.Secondary]: "bg-cffffff text-c0f172a border border-ce2e8f0 hover:bg-cf1f5f9",
  [ButtonVariant.Danger]: "bg-cffffff text-cdc2626 border border-ce2e8f0 hover:bg-cfef2f2",
};

export default function Button({
  className,
  type = "button",
  variant = ButtonVariant.Primary,
  isLoading = false,
  disabled,
  children,
  ...props
}: ButtonProps) {
  // A submit button works only once the page's JavaScript has loaded. Before
  // that (slow 3G), the browser would submit the form itself, as a GET with
  // the password in the address. A disabled default button also stops Enter.
  const hydrated = useHydrated();
  return (
    <button
      type={type}
      disabled={disabled || isLoading || (type === "submit" && !hydrated)}
      aria-busy={isLoading}
      className={cn(
        "inline-flex h-11 min-w-11 items-center justify-center gap-2 rounded-lg px-4 text-sm font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-60",
        VARIANT_CLASSES[variant],
        className
      )}
      {...props}
    >
      {isLoading ? sharedContent.loading : children}
    </button>
  );
}
