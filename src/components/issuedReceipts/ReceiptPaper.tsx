import { issuedReceiptsContent } from "@/resources/issuedReceipts";
import { ReceiptPaper as Paper } from "@/types/issuedReceipt";

// The receipt as the buyer reads it: the same words, in the same order, as
// its file.
export default function ReceiptPaper({ paper }: { paper: Paper }) {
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
        <p className="text-c16 tabular-nums text-c0f172a">{issuedReceiptsContent.receiptNumber(paper.number)}</p>
        <p className="text-c14 text-c5b6b80">{issuedReceiptsContent.madeOn(paper.madeOn)}</p>
        {paper.replaces && <p className="text-c14 tabular-nums text-c0f172a">{paper.replaces}</p>}
      </div>
      <div className="border-b border-ce2e8f0 pb-4">
        <p className="text-c24 font-inter-700 tabular-nums text-c0f172a sm:text-c30">{paper.amount}</p>
        <p className="text-c14 text-c334155">{paper.amountInWords}</p>
      </div>
      <dl className="flex flex-col gap-3">
        {paper.rows.map((row, index) => (
          <div key={index} className="flex flex-col gap-0.5 sm:flex-row sm:gap-3">
            <dt className="text-c14 text-c5b6b80 sm:w-48 sm:shrink-0">{row.label}</dt>
            <dd className="min-w-0 text-c16 font-inter-600 tabular-nums text-c0f172a">{row.value}</dd>
          </div>
        ))}
      </dl>
      {paper.notes.map((note) => (
        <p key={note} className="border-t border-ce2e8f0 pt-4 text-c12 text-c5b6b80">
          {note}
        </p>
      ))}
    </div>
  );
}
