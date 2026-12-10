"use client";

import Button from "@/components/shared/Button";
import FormError from "@/components/shared/FormError";
import { useShareEstates } from "@/hooks/useShareEstates";
import { estatePageContent } from "@/resources/estatePage";
import { ButtonVariant } from "@/utils/enum";

// "Share estate page" for one estate (any role: reps share too).
export default function ShareEstateButton({ estateId, variant = ButtonVariant.Primary, className }: { estateId: string; variant?: ButtonVariant; className?: string }) {
  const { share, isLoading, error } = useShareEstates();
  return (
    <div className="flex flex-col gap-2">
      <Button variant={variant} isLoading={isLoading} onClick={() => share([estateId])} className={className}>
        {isLoading ? estatePageContent.sharing : estatePageContent.share}
      </Button>
      <FormError message={error} />
    </div>
  );
}
