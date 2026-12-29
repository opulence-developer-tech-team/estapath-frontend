import Link from "@/components/shared/PageLink";
import { cn } from "@/lib/utils";
import { ButtonLinkProps } from "@/types/shared";
import { ButtonVariant } from "@/utils/enum";

// A link that looks like a Button (same sizes and colours), for actions that
// open another page.
const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  [ButtonVariant.Primary]: "ui-button-primary",
  [ButtonVariant.Secondary]: "ui-button-secondary border hover:border-c7c8ba1",
  [ButtonVariant.Danger]: "ui-button-danger border hover:border-cb42318",
};

export default function ButtonLink({ href, variant = ButtonVariant.Primary, className, external, disabled, children }: ButtonLinkProps) {
  const classes = cn(
    "ui-button min-w-12 items-center gap-2 rounded-c12 font-inter-600 transition-colors",
    VARIANT_CLASSES[variant],
    className
  );
  if (external) {
    const web = href.startsWith("http");
    // Without its address a link can't be opened in any way, a long press
    // included. It stays the same element, so a keyboard's place is kept.
    if (disabled) {
      return (
        <a role="link" aria-disabled="true" tabIndex={0} className={cn(classes, "cursor-not-allowed opacity-60")}>
          {children}
        </a>
      );
    }
    return (
      <a href={href} className={classes} {...(web && { target: "_blank", rel: "noopener noreferrer" })}>
        {children}
      </a>
    );
  }
  return (
    <Link href={href} className={classes}>
      {children}
    </Link>
  );
}
