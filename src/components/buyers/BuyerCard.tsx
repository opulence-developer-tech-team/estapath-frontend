import { ReactNode } from "react";

// A titled card on the buyer's page.
export default function BuyerCard({ id, title, children, aside }: { id: string; title: string; children: ReactNode; aside?: ReactNode }) {
  return (
    <section aria-labelledby={id} className="flex flex-col gap-4 rounded-c16 border border-cd5ddd9 bg-cffffff p-4 shadow-card sm:p-5">
      <div className="flex items-center justify-between gap-3">
        <h2 id={id} className="text-c18 font-inter-700 text-c13201b">
          {title}
        </h2>
        {aside}
      </div>
      {children}
    </section>
  );
}
