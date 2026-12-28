import StatusBadge from "@/components/shared/StatusBadge";
import { STANDING_BADGES, statementsContent } from "@/resources/statements";
import { StatementInstalment, StatementPaper as Paper } from "@/types/statement";
import { InstalmentStanding } from "@/utils/paperEnum";

const Rows = ({ rows }: { rows: { label: string; value: string }[] }) => (
  <dl className="flex flex-col gap-3">
    {rows.map(({ label, value }) => (
      <div key={label} className="flex flex-col gap-0.5 sm:flex-row sm:gap-3">
        <dt className="text-c14 text-c5b6b80 sm:w-48 sm:shrink-0">{label}</dt>
        <dd className="min-w-0 text-c16 font-inter-600 tabular-nums text-c0f172a">{value}</dd>
      </div>
    ))}
  </dl>
);

const Part = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <section aria-label={title} className="flex flex-col gap-3 border-t border-ce2e8f0 pt-4">
    <h2 className="text-c16 font-inter-700 text-c0f172a">{title}</h2>
    {children}
  </section>
);

const Lines = ({ lines }: { lines: string[] }) => (
  <ul className="flex flex-col gap-2">
    {lines.map((line, index) => (
      <li key={index} className="text-c14 tabular-nums text-c334155">
        {line}
      </li>
    ))}
  </ul>
);

const Instalments = ({ rows }: { rows: StatementInstalment[] }) => (
  <ul className="flex flex-col divide-y divide-cf1f5f9">
    {rows.map((row, index) => (
      <li key={index} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 py-2 text-c14">
        <span className="tabular-nums text-c0f172a">{row.due}</span>
        <span className="flex flex-wrap items-center gap-2 tabular-nums text-c334155">
          {statementsContent.paidOf(row.paid, row.amount)}
          <StatusBadge label={row.words} tone={STANDING_BADGES[row.standing]} />
        </span>
      </li>
    ))}
  </ul>
);

// The statement as the buyer reads it: the same words, in the same order, as
// its file. Paid instalments are folded here; the file lists them all.
export default function StatementPaper({ paper }: { paper: Paper }) {
  const { company } = paper;
  return (
    <div className="flex flex-col gap-4 break-words">
      <p className="text-c16 font-inter-700 text-c0f172a">{paper.forLine}</p>
      <div className="border-b border-ce2e8f0 pb-4">
        <p className="text-c18 font-inter-700 text-c0f172a">{company.name}</p>
        {[company.address, company.phone, company.registrationNumber].filter(Boolean).map((line) => (
          <p key={line} className="text-c14 text-c5b6b80">
            {line}
          </p>
        ))}
      </div>
      <div>
        <p className="text-c18 font-inter-700 text-c0f172a">{paper.title}</p>
        <p className="text-c16 text-c0f172a">{paper.asAt}</p>
      </div>
      <Rows rows={paper.totals} />
      {paper.sales.map((sale, index) => {
        const paid = sale.instalments.filter((row) => row.standing === InstalmentStanding.Paid);
        const rest = sale.instalments.filter((row) => row.standing !== InstalmentStanding.Paid);
        return (
          <Part key={index} title={sale.title}>
            <Rows rows={sale.rows} />
            {paid.length > 0 && (
              <details>
                <summary className="flex min-h-12 cursor-pointer items-center text-c14 font-inter-600 text-c1a5c48 underline underline-offset-4">{statementsContent.paidInstalments(paid.length)}</summary>
                <Instalments rows={paid} />
              </details>
            )}
            {rest.length > 0 && <Instalments rows={rest} />}
          </Part>
        );
      })}
      {paper.payments.length > 0 && (
        <Part title={statementsContent.payments}>
          <ul className="flex flex-col divide-y divide-cf1f5f9">
            {paper.payments.map((row, index) => (
              <li key={index} className="flex flex-col gap-0.5 py-2">
                <span className="flex flex-wrap justify-between gap-x-3 text-c16 tabular-nums text-c0f172a">
                  <span>{row.on}</span>
                  <span className="font-inter-600">{row.amount}</span>
                </span>
                <span className="text-c14 tabular-nums text-c5b6b80">{[row.how, row.reference && statementsContent.reference(row.reference), row.receipt && statementsContent.receipt(row.receipt)].filter(Boolean).join(" · ")}</span>
              </li>
            ))}
          </ul>
        </Part>
      )}
      {paper.corrections.length > 0 && (
        <Part title={statementsContent.corrections}>
          <Lines lines={paper.corrections} />
        </Part>
      )}
      {paper.held.length > 0 && (
        <Part title={statementsContent.held}>
          <Rows rows={paper.held} />
        </Part>
      )}
      {paper.checking.length > 0 && (
        <Part title={statementsContent.checking}>
          <Lines lines={paper.checking} />
        </Part>
      )}
      <div className="flex flex-col gap-1 border-t border-ce2e8f0 pt-4">
        {paper.notes.map((note) => (
          <p key={note} className="text-c12 text-c5b6b80">
            {note}
          </p>
        ))}
      </div>
    </div>
  );
}
