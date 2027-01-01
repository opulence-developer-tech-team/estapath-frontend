import ButtonLink from "@/components/shared/ButtonLink";
import { MissingStepProps } from "@/types/shared";

// A page that can't start yet because something comes first: what it is, and
// the way there (doc 19 §A1, the dead ends).
export default function MissingStep({ message, href, label }: MissingStepProps) {
  return (
    <div className="flex max-w-2xl flex-col gap-4 rounded-c12 border border-ce2e8f0 bg-cffffff p-4 shadow-card sm:p-6">
      <p className="text-c16 text-c334155">{message}</p>
      {href && label && (
        <ButtonLink href={href} className="sm:self-start">
          {label}
        </ButtonLink>
      )}
    </div>
  );
}
