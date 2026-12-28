import Button from "@/components/shared/Button";
import FormError from "@/components/shared/FormError";
import { sharedContent } from "@/resources/shared";
import { ButtonVariant } from "@/utils/enum";

// A part of the page whose scripts couldn't come: no network, most often.
export default function CouldNotOpen({ onRetry }: { onRetry: () => void }) {
  return (
    <div className="flex flex-col gap-3">
      <FormError message={sharedContent.networkError} hasOwnRetry />
      <Button variant={ButtonVariant.Secondary} className="self-start" onClick={onRetry}>
        {sharedContent.tryAgain}
      </Button>
    </div>
  );
}
