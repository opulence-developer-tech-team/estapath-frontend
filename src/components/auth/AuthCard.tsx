import { AuthCardProps } from "@/types/auth";

// A white card on the phone and beside the green panel on desktop.
export default function AuthCard({ title, description, children, footer }: AuthCardProps) {
  return (
    <section className="w-full max-w-md rounded-c20 border border-ce2e8f0 bg-cffffff p-6 shadow-card sm:p-8 lg:max-w-lg lg:border-0 lg:bg-transparent lg:p-0 lg:shadow-none">
      <h1 className="text-headline-s font-inter-700 tracking-tight sm:text-headline-m">{title}</h1>
      {description && <p className="mt-2 wrap-anywhere text-c16 text-c5b6b80">{description}</p>}
      <div className="mt-6">{children}</div>
      {footer && <div className="mt-6 border-t border-cf1f5f9 pt-5 uim:pt-6 text-center text-c16 text-c5b6b80">{footer}</div>}
    </section>
  );
}
