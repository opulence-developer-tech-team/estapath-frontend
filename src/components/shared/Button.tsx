"use client";

import { cn } from "@/lib/utils";
import { ButtonProps } from "@/types/shared";
import { ButtonVariant } from "@/utils/enum";
import { sharedContent } from "@/resources/shared";
import { useHydrated } from "@/hooks/useHydrated";
import Spinner from "@/components/shared/Spinner";

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  [ButtonVariant.Primary]: "ui-button-primary",
  [ButtonVariant.Secondary]: "ui-button-secondary border hover:border-c7c8ba1",
  [ButtonVariant.Danger]: "ui-button-danger border hover:border-cb42318",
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
  // A button works only once the page's JavaScript has loaded. Before that
  // (slow 3G), a submit button would let the browser submit the form itself,
  // as a GET with the password in the address (a disabled default button
  // also stops Enter), and any other button would do nothing. Doc 10 §8: the
  // server's HTML now shows screens before the scripts run, so every button
  // is disabled until then.
  const hydrated = useHydrated();
  return (
    <button
      type={type}
      disabled={disabled || isLoading || !hydrated}
      aria-busy={isLoading}
      className={cn(
        "ui-button min-w-12 items-center gap-2 rounded-c12 font-inter-600 transition-colors disabled:cursor-not-allowed disabled:opacity-60",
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
