"use client";

import { cn } from "@/lib/utils";
import { ButtonProps } from "@/types/shared";
import { ButtonVariant } from "@/utils/enum";
import { sharedContent } from "@/resources/shared";
import { useHydrated } from "@/hooks/useHydrated";
import Spinner from "@/components/shared/Spinner";

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  [ButtonVariant.Primary]: "bg-c1a5c48 text-cffffff hover:bg-c134636",
  [ButtonVariant.Secondary]: "bg-cffffff text-c13201b border border-cd5ddd9 hover:border-c7b8882 hover:bg-cf4f6f5",
  [ButtonVariant.Danger]: "bg-cffffff text-cb42318 border border-cd5ddd9 hover:border-cb42318 hover:bg-cfdeceb",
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
        "inline-flex h-12 min-w-12 items-center justify-center gap-2 rounded-c12 px-5 text-c16 font-inter-600 transition-colors disabled:cursor-not-allowed disabled:opacity-60",
        VARIANT_CLASSES[variant],
        className
      )}
      {...props}
    >
      {isLoading ? (
        <>
          <Spinner />
          {sharedContent.loading}
        </>
      ) : (
        children
      )}
    </button>
  );
}
