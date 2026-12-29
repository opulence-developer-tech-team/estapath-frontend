"use client";

import { SubmitEvent, useState } from "react";
import Link from "@/components/shared/PageLink";
import { useRouter } from "next/navigation";
import TermsFields from "@/components/sales/TermsFields";
import SchedulePreview from "@/components/sales/SchedulePreview";
import Button from "@/components/shared/Button";
import FormError from "@/components/shared/FormError";
import Input from "@/components/shared/Input";
import LoadingState from "@/components/shared/LoadingState";
import PageHeader from "@/components/shared/PageHeader";
import TextArea from "@/components/shared/TextArea";
import { useHttp } from "@/hooks/useHttp";
import { useIdempotencyKey } from "@/hooks/useIdempotencyKey";
import { useMarket } from "@/hooks/useMarket";
import { useSale } from "@/hooks/useSale";
import { salePage, salePlanChangeApi, salePlanChangePreviewApi } from "@/constants/sale";
import { salesContent } from "@/resources/sales";
import { PlanChangePreview } from "@/types/sale";
import { formText } from "@/utils/auth";
import { formatMoney, fromMinorUnits, toMinorUnits } from "@/utils/money";
import { readTerms } from "@/utils/terms";
import { ButtonVariant, HttpMethod, LoadingShape } from "@/utils/enum";
import { placeholders } from "@/resources/placeholders";
import { salesCardContent } from "@/resources/salesCard";

// /sales/[id]/change-plan: an Owner/Admin changes the price and terms with a
// reason (Q26). The preview shows the instalments kept (money already on
// them) and the new ones; any change hides it until shown again.
export default function PlanChangeForm() {
  const router = useRouter();
  const { data, error } = useSale();
  const { market } = useMarket();
  const previewRequest = useHttp();
  const saveRequest = useHttp();
  const idempotencyHeaders = useIdempotencyKey();
  const [formError, setFormError] = useState<string | null>(null);
  const [preview, setPreview] = useState<{ body: Record<string, unknown>; result: PlanChangePreview } | null>(null);

  if (!data || !market) return error ? <FormError message={error} /> : <LoadingState message={salesContent.loadingSale} shape={LoadingShape.Form} />;
  const { sale } = data;
  const locale = market.locale;
  const money = (minor: number) => formatMoney(minor, sale.currency, locale);

  const readForm = (form: HTMLFormElement): { problem: string } | { body: Record<string, unknown> } => {
    const fields = new FormData(form);
    const priceMinor = toMinorUnits(formText(fields, "price"), sale.currency);
    if (priceMinor === null || priceMinor < 1) return { problem: salesContent.badPrice };
    const firstDueDate = formText(fields, "firstDueDate");
    if (!firstDueDate) return { problem: salesContent.chooseADate };
    const terms = readTerms(fields, sale.currency);
    if ("problem" in terms) return terms;
    return { body: { priceMinor, firstDueDate, ...terms.body } };
  };

  const handleSubmit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    if (!preview) {
      const read = readForm(form);
      setFormError("problem" in read ? read.problem : null);
      if ("problem" in read) return;
      previewRequest.sendHttpRequest({
        requestConfig: { url: salePlanChangePreviewApi(sale.id), method: HttpMethod.Post, body: read.body },
        successRes: (res) => setPreview({ body: read.body, result: res.data.data.preview as PlanChangePreview }),
      });
      return;
    }
    const reason = formText(new FormData(form), "reason");
    if (!reason) return setFormError(salesContent.needReason);
    setFormError(null);
    const body = { ...preview.body, reason };
    saveRequest.sendHttpRequest({
      requestConfig: { url: salePlanChangeApi(sale.id), method: HttpMethod.Post, body, headers: idempotencyHeaders(body) },
      successRes: () => router.push(salePage(sale.id)),
    });
  };

  const lines = preview
    ? [
        ...preview.result.kept.map((row) => ({
          key: `kept-${row.sequence}`,
          label: row.sequence === 0 ? salesCardContent.deposit : salesCardContent.instalment(row.sequence),
          dueDate: row.dueDate,
          amountMinor: row.amountDueMinor,
          note: salesContent.kept,
        })),
        ...preview.result.instalments.map((line) => ({
          key: String(line.sequence),
          label: line.sequence === 0 ? salesCardContent.deposit : salesCardContent.instalment(line.sequence),
          dueDate: line.dueDate,
          amountMinor: line.amountDueMinor,
        })),
      ]
    : [];

  return (
    <>
      <Link href={salePage(sale.id)} className="mb-3 inline-flex min-h-11 items-center text-c14 font-inter-600 text-c1a5c48 underline underline-offset-4">
        {salesContent.back(salesCardContent.saleTitle(sale.unit.label))}
      </Link>
      <PageHeader title={salesContent.planChangeTitle} description={salesContent.planChangeDescription} />
      <form
        onSubmit={handleSubmit}
        // The reason is part of the saved request, not of the previewed one.
        onChange={(event) => preview && (event.target as HTMLElement).getAttribute("name") !== "reason" && setPreview(null)}
        aria-label={salesContent.planChangeTitle}
        className="flex max-w-2xl flex-col gap-5 rounded-c12 border border-ce2e8f0 bg-cffffff p-4 shadow-card sm:p-6"
        noValidate
      >
        <FormError message={formError ?? previewRequest.error ?? saveRequest.error} />
        <Input
          label={salesContent.newPrice(sale.currency)} placeholder={placeholders.price}
          name="price"
          inputMode="decimal"
          autoComplete="off"
          className="tabular-nums"
          defaultValue={fromMinorUnits(sale.priceMinor, sale.currency)}
          required
        />
        <TermsFields estateId={sale.estate.id} market={market} initialPlanId={sale.plan.paymentPlanId} />
        <Input label={salesContent.firstDueDate} name="firstDueDate" type="date" defaultValue={sale.plan.firstDueDate} className="tabular-nums" required />

        {preview && (
          <section aria-labelledby="plan-preview" className="flex flex-col gap-3">
            <h2 id="plan-preview" className="text-c18 font-inter-700 text-c0f172a">
              {salesContent.previewTitle}
            </h2>
            <p className="text-c14 text-c5b6b80">
              {preview.result.terms.name} · {money(preview.result.priceMinor)}
            </p>
            <SchedulePreview lines={lines} currency={preview.result.currency} locale={locale} totalLabel={salesContent.total} />
            <TextArea label={salesContent.why} placeholder={placeholders.planChangeReason} name="reason" hint={salesContent.whyHint} maxLength={500} rows={3} required />
            <p className="text-c14 text-c5b6b80">{salesContent.previewNote}</p>
          </section>
        )}

        <div className="grid grid-cols-1 gap-2 sm:flex">
          {preview ? (
            <Button type="submit" isLoading={saveRequest.isLoading}>
              {salesContent.savePlanChange}
            </Button>
          ) : (
            <Button type="submit" isLoading={previewRequest.isLoading}>
              {salesContent.preview}
            </Button>
          )}
          <Button variant={ButtonVariant.Secondary} onClick={() => router.push(salePage(sale.id))}>
            {salesContent.cancel}
          </Button>
        </div>
      </form>
    </>
  );
}
