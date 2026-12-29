"use client";

import Link from "@/components/shared/PageLink";
import Button from "@/components/shared/Button";
import Icon from "@/components/shared/Icon";
import { paymentPage } from "@/constants/payment";
import { CONFIDENCE_LABELS, DUPLICATE_WHY, WARNING_TEXT, duplicateLine, matchReason, receiptsContent } from "@/resources/receipts";
import { receiptReaderContent } from "@/resources/receiptReader";
import { ReceiptMatch, ReceiptRead } from "@/types/receipt";
import { cn } from "@/lib/utils";
import { formatCalendarDate, formatDateInZone } from "@/utils/format";
import { formatMoney } from "@/utils/money";
import { ButtonVariant, IconName, MatchConfidence, ReceiptWarning } from "@/utils/enum";

// What a read found (11 §10): what to check, possible duplicates, and the
// buyers it may be from as 48 px choices with their reasons. The form
// below is already filled in; nothing is recorded until the person does.
export const matchKey = (match: ReceiptMatch) => `${match.buyer.id}:${match.sale?.id ?? ""}`;

export default function ReceiptReadResult({
  result,
  currency,
  locale,
  timezone,
  chosen,
  onChoose,
  onReset,
}: {
  result: ReceiptRead;
  currency: string;
  locale: string;
  timezone: string;
  // Present when the person picks the buyer here (no buyer in the address).
  chosen?: string | null;
  onChoose?: (match: ReceiptMatch | null) => void;
  onReset: () => void;
}) {
  const { read } = result;
  // "Not a receipt" is already the status line.
  const warnings = result.warnings.filter((warning) => warning !== ReceiptWarning.NotAReceipt);
  return (
    <section aria-label={receiptReaderContent.title} className="flex flex-col gap-3 rounded-c12 border border-c5b21b6/30 bg-cf5f3ff p-4">
      <p role="status" className="inline-flex gap-2 text-c14 font-inter-600 text-c5b21b6">
        <Icon name={IconName.Sparkle} className="mt-0.5 size-4 shrink-0" />
        {result.isReceipt ? receiptsContent.readDone : receiptsContent.notAReceipt}
      </p>
      {result.isReceipt && (read.receivingBank || read.narration) && (
        <ul className="flex flex-col gap-1 text-c14 text-c334155">
          {read.receivingBank && <li>{receiptsContent.receivingBank(read.receivingBank)}</li>}
          {read.narration && <li className="wrap-break-word">{receiptsContent.narration(read.narration)}</li>}
        </ul>
      )}
      {warnings.length > 0 && (
        // The note wraps the list: role="note" on the <ul> itself would take
        // away its list role and leave the items without one (axe listitem).
        <div role="note" className="rounded-c10 border border-cf3d58a bg-cfff6df px-3 py-2 text-c14 text-c7a4a04">
          <ul className="flex flex-col gap-1">
            {warnings.map((warning) => (
              <li key={warning}>{WARNING_TEXT[warning]}</li>
            ))}
          </ul>
        </div>
      )}
      {result.duplicates.length > 0 && (
        <div role="alert" className="flex flex-col gap-1 rounded-c10 border border-cbe123c/30 bg-cfff1f2 p-3 text-c14 text-cbe123c">
          <p className="font-inter-600">{receiptsContent.duplicatesTitle}</p>
          <ul className="flex flex-col gap-1">
            {result.duplicates.map((row, index) => (
              <li key={row.paymentId ?? index} className="tabular-nums">
                {duplicateLine(formatMoney(row.amountMinor, row.currency, locale), formatDateInZone(row.paidAt, timezone, locale), DUPLICATE_WHY[row.why])}{" "}
                {row.paymentId && (
                  <Link href={paymentPage(row.paymentId)} target="_blank" className="font-inter-600 underline underline-offset-4">
                    {receiptsContent.openPayment}
                  </Link>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
      {result.isReceipt && onChoose && (
        <fieldset className="flex flex-col gap-2">
          <legend className="text-c16 font-inter-700 text-c0f172a">{receiptsContent.matchesTitle}</legend>
          <p className="text-c14 text-c5b6b80">{result.matches.length ? receiptsContent.matchesHint : receiptsContent.noMatch}</p>
          {result.matches.map((match) => {
            const value = matchKey(match);
            const selected = chosen === value;
            return (
              <label
                key={value}
                className={cn(
                  "flex min-h-12 cursor-pointer gap-3 rounded-c12 border bg-cffffff p-3",
                  selected ? "border-c5b21b6 ring-2 ring-c5b21b6/30" : "border-ce2e8f0 hover:border-c7c8ba1"
                )}
              >
                <input type="radio" name="receipt-match" value={value} checked={selected} onChange={() => onChoose(match)} className="mt-1 size-5 accent-c5b21b6" />
                <span className="flex min-w-0 flex-col gap-1">
                  <span className="text-c16 font-inter-600 text-c0f172a">
                    {match.buyer.name}
                    {match.sale && <span className="font-inter-400 text-c334155">{` · ${match.sale.unitLabel}, ${match.sale.estateName}`}</span>}
                  </span>
                  <span className={cn("text-c14 font-inter-600", match.confidence === MatchConfidence.High ? "text-c5b21b6" : "text-c334155")}>{CONFIDENCE_LABELS[match.confidence]}</span>
                  <ul className="flex flex-col text-c14 text-c334155">
                    {match.reasons.map((reason, index) => (
                      <li key={index}>
                        {matchReason(
                          reason.kind,
                          reason.amountMinor !== undefined ? formatMoney(reason.amountMinor, currency, locale) : undefined,
                          reason.dueDate ? formatCalendarDate(reason.dueDate, locale) : undefined,
                          reason.unitLabel
                        )}
                      </li>
                    ))}
                  </ul>
                </span>
              </label>
            );
          })}
          <label className={cn("flex min-h-12 cursor-pointer items-center gap-3 rounded-c12 border bg-cffffff p-3", chosen === null ? "border-c5b21b6" : "border-ce2e8f0")}>
            <input type="radio" name="receipt-match" checked={chosen === null} onChange={() => onChoose(null)} className="size-5 accent-c5b21b6" />
            <span className="text-c16 text-c0f172a">{receiptsContent.leaveUnmatched}</span>
          </label>
        </fieldset>
      )}
      {result.isReceipt && <p className="text-c14 text-c334155">{receiptsContent.pending}</p>}
      <Button variant={ButtonVariant.Secondary} className="sm:self-start" onClick={onReset}>
        {receiptsContent.readAnother}
      </Button>
    </section>
  );
}
