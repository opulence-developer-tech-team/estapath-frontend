"use client";

import { SubmitEvent, useState } from "react";
import Link from "@/components/shared/PageLink";
import { useSelector } from "react-redux";
import BuyerCard from "@/components/buyers/BuyerCard";
import MatchForm from "@/components/payments/MatchForm";
import PaymentStatusBadge from "@/components/payments/PaymentStatusBadge";
import ReceiptImage from "@/components/payments/ReceiptImage";
import BuyerLink from "@/components/removals/BuyerLink";
import ReceiptWarnings from "@/components/issuedReceipts/LazyReceiptWarnings";
import Button from "@/components/shared/Button";
import ButtonLink from "@/components/shared/ButtonLink";
import FormError from "@/components/shared/FormError";
import { PaymentPageSkeleton } from "@/components/shell/PageSkeletons";
import { useSnackbar } from "@/components/shell/SnackbarProvider";
import TextArea from "@/components/shared/TextArea";
import { useHttp } from "@/hooks/useHttp";
import { useIdempotencyKey } from "@/hooks/useIdempotencyKey";
import { useMarket } from "@/hooks/useMarket";
import { usePayment } from "@/hooks/usePayment";
import { useIsOwner, usePermission } from "@/hooks/usePermission";
import { ROUTES } from "@/constants/auth";
import { salePage } from "@/constants/sale";
import { paymentActionApi, paymentPage, paymentReceiptPage, paymentRefundPage, paymentReversePage } from "@/constants/payment";
import { PAYMENT_STATUS_DESCRIPTIONS, PAYMENT_STATUS_LABELS, methodLabel, paymentsContent } from "@/resources/payments";
import { RootState } from "@/store/redux";
import { PaymentDetailData, PublicPaymentEvent } from "@/types/payment";
import { formText } from "@/utils/auth";
import { formatDateInZone, formatInZone } from "@/utils/format";
import { formatMoney } from "@/utils/money";
import { ButtonVariant, HttpMethod, PaymentAction, PaymentEventType, PaymentStatus, Permission, VerificationStatus } from "@/utils/enum";
import { cardDescriptions } from "@/resources/cards";
import { placeholders } from "@/resources/placeholders";

const Row = ({ label, children }: { label: string; children: React.ReactNode }) => (
  <div className="flex flex-col gap-0.5 sm:flex-row sm:gap-3">
    <dt className="text-c14 text-c5b6b80 sm:w-40 sm:shrink-0">{label}</dt>
    <dd className="min-w-0 text-c14 text-c0f172a">{children}</dd>
  </div>
);

const Figure = ({ label, value }: { label: string; value: string }) => (
  <div className="rounded-c12 border border-ce2e8f0 bg-cffffff p-4">
    <p className="text-c12 font-inter-600 text-c334155">{label}</p>
    <p className="mt-0.5 text-c16 font-inter-700 tabular-nums text-c0f172a">{value}</p>
  </div>
);

// /payments/[id]: one payment. What it is, its receipt and possible
// duplicates, where its money is, its history, and the decisions this
// person may take: confirm or reject, correct the outcome (with a reason),
// match or move it, and (Owner/Admin) reverse or refund it.
export default function PaymentDetail() {
  const { data, setData, error } = usePayment();
  const { market } = useMarket();
  const timezone = useSelector((state: RootState) => state.auth.organization?.timezone) ?? "UTC";
  const isOwner = useIsOwner();
  const canVerify = usePermission(Permission.VerifyPayments);
  const canRecord = usePermission(Permission.RecordPayments);
  const decide = useHttp();
  const idempotencyHeaders = useIdempotencyKey();
  const [open, setOpen] = useState<PaymentAction | null>(null);
  // UI-M: a decision is confirmed in a snackbar. Never with Undo: money
  // decisions keep their own confirm steps and reasons.
  const snackbar = useSnackbar();
  const [formError, setFormError] = useState<string | null>(null);

  if (!data || !market) return error ? <FormError message={error} /> : <PaymentPageSkeleton label={paymentsContent.loadingPayment} />;
  const { payment, events } = data;
  const locale = market.locale;
  const money = (minor: number) => formatMoney(minor, payment.currency, locale);
  const day = (value: string) => formatDateInZone(value, timezone, locale);
  const pending = payment.verificationStatus === VerificationStatus.PendingVerification;
  const confirmed = payment.verificationStatus === VerificationStatus.Confirmed;
  // A correction flips the outcome; not once money has gone back out.
  const oppositeLabel = PAYMENT_STATUS_LABELS[confirmed ? PaymentStatus.Rejected : PaymentStatus.Confirmed];
  const canCorrect = !pending && isOwner && payment.reversedMinor === 0 && payment.refundedMinor === 0;

  const saved = (next: PaymentDetailData, message: string) => {
    setData(next);
    setOpen(null);
    setFormError(null);
    snackbar.show({ message });
  };

  const send = (action: "confirm" | "reject", body: Record<string, unknown>, message: string) => {
    decide.sendHttpRequest({
      requestConfig: { url: paymentActionApi(payment.id, action), method: HttpMethod.Post, body, headers: idempotencyHeaders({ action, body }) },
      successRes: (res) => saved(res.data.data as PaymentDetailData, message),
    });
  };

  const reject = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const reason = formText(new FormData(event.currentTarget), "reason");
    setFormError(reason ? null : paymentsContent.needReason);
    if (reason) send("reject", { reason }, paymentsContent.rejected);
  };

  // The outcome flips, naming the one it replaces (04 §6).
  const correct = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const reason = formText(new FormData(event.currentTarget), "reason");
    setFormError(reason ? null : paymentsContent.needReason);
    if (!reason) return;
    send(confirmed ? "reject" : "confirm", { supersedesEventId: payment.currentVerificationEventId, reason }, paymentsContent.corrected);
  };

  const eventLine = (event: PublicPaymentEvent) => {
    switch (event.type) {
      case PaymentEventType.Matched:
        if (event.isAnotherBuyer) return paymentsContent.matchedToAnother;
        return paymentsContent.event[PaymentEventType.Matched](event.buyer?.name ?? "", event.sale?.unitLabel);
      case PaymentEventType.Reversed:
      case PaymentEventType.Refunded:
        return paymentsContent.event[event.type](money(event.amountMinor ?? 0));
      default:
        return paymentsContent.event[event.type];
    }
  };

  // Once confirmed there may be a receipt, even if it was taken back since.
  const hasReceipt = payment.isMatched && events.some((event) => event.type === PaymentEventType.VerificationConfirmed);
  const canReturnMoney = isOwner && confirmed && payment.remainingMinor > 0;
  const backHref = payment.sale ? salePage(payment.sale.id) : ROUTES.PAYMENTS;

  return (
    <div data-ui-m>
      <Link href={backHref} className="mb-2 inline-flex min-h-12 items-center text-c14 font-inter-600 text-c1a5c48 underline underline-offset-4">
        {payment.sale ? paymentsContent.backToSale(payment.sale.unitLabel) : paymentsContent.back}
      </Link>
      <header className="mb-6 flex flex-col gap-1">
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-c24 font-inter-700 tracking-tight tabular-nums text-c0f172a">{paymentsContent.paymentTitle(money(payment.amountMinor))}</h1>
          <PaymentStatusBadge status={payment.status} />
        </div>
        <p className="text-c14 tabular-nums text-c5b6b80">
          {paymentsContent.paidOn(day(payment.paidAt))} · {methodLabel(payment.method)}
        </p>
        {/* UI-M B3: what this status means for the money. */}
        <p data-testid="payment-status-description" className="text-body-m text-c334155">
          {PAYMENT_STATUS_DESCRIPTIONS[payment.status]}
        </p>
      </header>

      <div className="flex flex-col gap-4">
        {data.receiptsToTell.length > 0 && <ReceiptWarnings receipts={data.receiptsToTell} />}
        {/* The decisions, first on a phone. */}
        {pending && payment.isMatched && canVerify && (
          <section aria-label={paymentsContent.confirm} className="flex flex-col gap-4 rounded-c12 border border-ce2e8f0 bg-cffffff p-4 shadow-card">
            <FormError message={formError ?? decide.error} />
            {open === PaymentAction.Reject ? (
              <form onSubmit={reject} aria-label={paymentsContent.reject} className="flex flex-col gap-4" noValidate>
                <TextArea label={paymentsContent.rejectReason} placeholder={placeholders.rejectReason} name="reason" rows={2} maxLength={500} hint={paymentsContent.rejectHint} required />
                <div className="grid grid-cols-1 gap-2 sm:flex">
                  <Button type="submit" variant={ButtonVariant.Danger} isLoading={decide.isLoading}>
                    {paymentsContent.confirmReject}
                  </Button>
                  <Button variant={ButtonVariant.Secondary} onClick={() => setOpen(null)}>
                    {paymentsContent.cancel}
                  </Button>
                </div>
              </form>
            ) : (
              <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
                <p className="col-span-2 mb-1 text-c14 text-c0f172a sm:w-full">{paymentsContent.confirmNow}</p>
                <Button isLoading={decide.isLoading} onClick={() => send("confirm", {}, paymentsContent.confirmed)}>
                  {paymentsContent.confirm}
                </Button>
                <Button variant={ButtonVariant.Secondary} onClick={() => setOpen(PaymentAction.Reject)}>
                  {paymentsContent.reject}
                </Button>
              </div>
            )}
          </section>
        )}

        {((!payment.isMatched && canRecord) || (payment.isMatched && isOwner)) && (
          <BuyerCard id="payment-match" title={payment.isMatched ? paymentsContent.rematch : paymentsContent.match}>
            {open === PaymentAction.Match ? (
              <MatchForm payment={payment} onSaved={saved} onCancel={() => setOpen(null)} />
            ) : (
              <Button variant={payment.isMatched ? ButtonVariant.Secondary : ButtonVariant.Primary} className="sm:self-start" onClick={() => setOpen(PaymentAction.Match)}>
                {payment.isMatched ? paymentsContent.rematch : paymentsContent.match}
              </Button>
            )}
          </BuyerCard>
        )}

        {confirmed && (
          <section aria-labelledby="payment-figures" className="flex flex-col gap-2">
            <h2 id="payment-figures" className="text-c18 font-inter-700 text-c0f172a">
              {paymentsContent.figuresTitle}
            </h2>
            <p className="text-body-m text-c5b6b80">{cardDescriptions.paymentFigures}</p>
            {/* Three to a row at most, so a large amount fits its card (P4-S5). */}
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              <Figure label={paymentsContent.onInstalments} value={money(payment.appliedMinor)} />
              <Figure label={paymentsContent.credit} value={money(payment.creditMinor)} />
              <Figure label={paymentsContent.unapplied} value={money(payment.unappliedMinor)} />
              <Figure label={paymentsContent.reversed} value={money(payment.reversedMinor)} />
              <Figure label={paymentsContent.refunded} value={money(payment.refundedMinor)} />
            </div>
          </section>
        )}

        {hasReceipt && (
          <ButtonLink href={paymentReceiptPage(payment.id)} variant={ButtonVariant.Secondary} className="sm:self-start">
            {paymentsContent.receiptForBuyer}
          </ButtonLink>
        )}

        {canReturnMoney && (
          <div className="grid grid-cols-1 gap-2 sm:flex">
            <ButtonLink href={paymentRefundPage(payment.id)} variant={ButtonVariant.Secondary}>
              {paymentsContent.refund}
            </ButtonLink>
            <ButtonLink href={paymentReversePage(payment.id)} variant={ButtonVariant.Danger}>
              {paymentsContent.reverse}
            </ButtonLink>
          </div>
        )}

        {payment.possibleDuplicates.length > 0 && (
          <section aria-labelledby="payment-duplicates" className="flex flex-col gap-2 rounded-c12 border border-cbe123c/30 bg-cfff1f2 p-4 text-cbe123c">
            <h2 id="payment-duplicates" className="text-c16 font-inter-700">
              {paymentsContent.duplicatesTitle}
            </h2>
            <p className="text-c14">{paymentsContent.duplicatesHint}</p>
            <ul className="flex flex-col gap-1">
              {payment.possibleDuplicates.map((row, index) => (
                <li key={row.id ?? index} className="text-c14 tabular-nums">
                  {paymentsContent.duplicateLine(money(row.amountMinor), day(row.paidAt))}
                  {row.reference && ` · ${row.reference}`}{" "}
                  {row.id && (
                    <Link href={paymentPage(row.id)} className="font-inter-600 underline underline-offset-4">
                      {paymentsContent.viewPayment}
                    </Link>
                  )}
                </li>
              ))}
            </ul>
          </section>
        )}

        <BuyerCard id="payment-details" title={paymentsContent.detailsTitle}>
          <dl className="flex flex-col gap-4">
            <Row label={paymentsContent.buyer}>
              {payment.buyer ? (
                <BuyerLink buyer={payment.buyer} />
              ) : (
                paymentsContent.noBuyer
              )}
            </Row>
            {payment.sale && (
              <Row label={paymentsContent.sale}>
                <Link href={salePage(payment.sale.id)} className="font-inter-600 text-c1a5c48 underline underline-offset-4">
                  {paymentsContent.forSale(payment.sale.unitLabel)}
                </Link>
                {!payment.sale.isActive && ` ${paymentsContent.saleCancelled}`}
              </Row>
            )}
            <Row label={paymentsContent.method_}>{methodLabel(payment.method)}</Row>
            {payment.reference && <Row label={paymentsContent.reference_}>{payment.reference}</Row>}
            {payment.importCode && <Row label={paymentsContent.source_}>{paymentsContent.imported(payment.importCode)}</Row>}
            <Row label={paymentsContent.sender}>
              {payment.sender.isAnonymised
                ? paymentsContent.senderAnonymised
                : [payment.sender.name, payment.sender.bank, payment.sender.accountLast4 && `••••${payment.sender.accountLast4}`].filter(Boolean).join(" · ") || "—"}
            </Row>
          </dl>
          <p className="text-c12 tabular-nums text-c5b6b80">{paymentsContent.recordedOn(payment.recordedBy.name, formatInZone(payment.createdAt, timezone, locale))}</p>
        </BuyerCard>

        <BuyerCard id="payment-receipt" title={paymentsContent.receiptTitle}>
          {payment.receipt ? <ReceiptImage id={payment.receipt.id} /> : <p className="text-c14 text-c5b6b80">{paymentsContent.noReceipt}</p>}
        </BuyerCard>

        <BuyerCard id="payment-history" title={paymentsContent.historyTitle}>
          <ol className="flex flex-col gap-4">
            {events.map((event) => (
              <li key={event.id} className="flex flex-col gap-0.5 border-l-2 border-ce2e8f0 pl-3">
                <p className="text-c14 font-inter-600 tabular-nums text-c0f172a">
                  {event.supersedesEventId && event.type !== PaymentEventType.Matched ? `${paymentsContent.correction}: ` : ""}
                  {eventLine(event)}
                </p>
                {event.reason && <p className="text-c14 text-c334155">{paymentsContent.eventReason(event.reason)}</p>}
                {event.refund && <p className="text-c14 tabular-nums text-c334155">{paymentsContent.payout(methodLabel(event.refund.method), event.refund.payoutReference, day(event.refund.paidOutAt))}</p>}
                <p className="text-c12 tabular-nums text-c5b6b80">{paymentsContent.by(event.actorName ?? "—", formatInZone(event.createdAt, timezone, locale))}</p>
              </li>
            ))}
            {events.length === 0 && <li className="text-c14 text-c5b6b80">{paymentsContent.recordedOn(payment.recordedBy.name, formatInZone(payment.createdAt, timezone, locale))}</li>}
          </ol>
        </BuyerCard>

        {canCorrect && (
          <BuyerCard id="payment-correct" title={paymentsContent.correct}>
            {open === PaymentAction.Correct ? (
              <form onSubmit={correct} aria-label={paymentsContent.correct} className="flex flex-col gap-4" noValidate>
                <FormError message={formError ?? decide.error} />
                <p className="text-c14 text-c334155">{paymentsContent.correctTo(oppositeLabel)}</p>
                <TextArea label={paymentsContent.correctReason} placeholder={placeholders.correctReason} name="reason" rows={2} maxLength={500} hint={paymentsContent.correctHint} required />
                <div className="grid grid-cols-1 gap-2 sm:flex">
                  <Button type="submit" isLoading={decide.isLoading}>
                    {paymentsContent.saveCorrection}
                  </Button>
                  <Button variant={ButtonVariant.Secondary} onClick={() => setOpen(null)}>
                    {paymentsContent.cancel}
                  </Button>
                </div>
              </form>
            ) : (
              <Button variant={ButtonVariant.Secondary} className="sm:self-start" onClick={() => setOpen(PaymentAction.Correct)}>
                {paymentsContent.correctTo(oppositeLabel)}
              </Button>
            )}
          </BuyerCard>
        )}
      </div>
    </div>
  );
}
