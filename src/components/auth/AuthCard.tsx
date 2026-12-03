import { AuthCardProps } from "@/types/auth";

export default function AuthCard({ title, description, children, footer }: AuthCardProps) {
  return (
    <section className="w-full max-w-md rounded-2xl border border-ce2e8f0 bg-cffffff p-6 shadow-sm sm:p-8">
      <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
      {description && <p className="mt-1.5 text-sm text-c64748b">{description}</p>}
      <div className="mt-6">{children}</div>
      {footer && <div className="mt-6 border-t border-cf1f5f9 pt-4 text-center text-sm text-c64748b">{footer}</div>}
    </section>
  );
}
