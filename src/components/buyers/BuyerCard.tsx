import { ReactNode } from "react";

// A titled card on the buyer's page.
export default function BuyerCard({ id, title, children, aside }: { id: string; title: string; children: ReactNode; aside?: ReactNode }) {
  return (
    <section aria-labelledby={id} className="flex flex-col gap-4 rounded-c12 border border-ce2e8f0 bg-cffffff p-4 shadow-card sm:p-5 uim:sm:p-6">
      <div className="flex items-center justify-between gap-3">
        <h2 id={id} className="text-c18 font-inter-700 text-c0f172a">
          {title}
        </h2>
        {aside}
      </div>
      {children}
    </section>
  );
}
