import { AuthCardProps } from "@/types/auth";

// A white card on the phone and beside the green panel on desktop.
export default function AuthCard({ title, description, children, footer }: AuthCardProps) {
  return (
    <section className="w-full max-w-md rounded-c20 border border-cd5ddd9 bg-cffffff p-6 shadow-card sm:p-8 lg:max-w-lg lg:border-0 lg:bg-transparent lg:p-0 lg:shadow-none">
      <h1 className="text-c24 font-inter-700 tracking-tight sm:text-c30">{title}</h1>
      {description && <p className="mt-2 text-c16 text-c55625c">{description}</p>}
      <div className="mt-6">{children}</div>
      {footer && <div className="mt-6 border-t border-ce7ece9 pt-5 text-center text-c16 text-c55625c">{footer}</div>}
    </section>
  );
}
