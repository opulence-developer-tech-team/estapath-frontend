"use client";

import { FormErrorProps } from "@/types/auth";
import { ButtonVariant } from "@/utils/enum";
import { sharedContent } from "@/resources/shared";
import { retryStore } from "@/lib/retryStore";
import Button from "@/components/shared/Button";

// Messages that mean "the service or the connection failed, not you": they
// come with a Try again button that sends the failed request again (P2-FIX).
const RETRYABLE = [sharedContent.serviceUnavailable, sharedContent.networkError];

export default function FormError({ message, hasOwnRetry }: FormErrorProps) {
  if (!message) return null;
  const retryable = !hasOwnRetry && RETRYABLE.includes(message);

  return (
    <p
      role="alert"
      className="flex flex-wrap items-center justify-between gap-3 rounded-c12 border border-cb42318/30 bg-cfdeceb px-4 py-3 text-c14 font-inter-500 text-cb42318"
    >
      <span>{message}</span>
      {retryable && (
        <Button variant={ButtonVariant.Secondary} className="h-10 px-4 text-c14" onClick={() => retryStore.retryAll()}>
          {sharedContent.tryAgain}
        </Button>
      )}
    </p>
  );
}
