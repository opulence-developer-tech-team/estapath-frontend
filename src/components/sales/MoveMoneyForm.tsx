"use client";

import { SubmitEvent, useState } from "react";
import Link from "@/components/shared/PageLink";
import { useRouter } from "next/navigation";
import Button from "@/components/shared/Button";
import FormError from "@/components/shared/FormError";
import Input from "@/components/shared/Input";
import LoadingState from "@/components/shared/LoadingState";
import PageHeader from "@/components/shared/PageHeader";
import Select from "@/components/shared/Select";
import TextArea from "@/components/shared/TextArea";
import { useHttp } from "@/hooks/useHttp";
import { useIdempotencyKey } from "@/hooks/useIdempotencyKey";
import { useMarket } from "@/hooks/useMarket";
import { useSale } from "@/hooks/useSale";
import { saleReallocateApi, salePage } from "@/constants/sale";
import { salesContent } from "@/resources/sales";
import { SaleInstalment } from "@/types/sale";
import { formText } from "@/utils/auth";
import { formatMoney, toMinorUnits } from "@/utils/money";
import { ButtonVariant, HttpMethod, LoadingShape } from "@/utils/enum";
import { placeholders } from "@/resources/placeholders";
import { salesCardContent } from "@/resources/salesCard";

const instalmentName = (row: SaleInstalment) => (row.isDeposit ? salesCardContent.deposit : salesCardContent.instalment(row.sequence));

// /sales/[id]/move-money (Q28): an Owner/Admin moves money already paid on
// one instalment to another that still owes, with a reason. The sale's paid
// and balance don't change; the buyer's timeline and the activity log record it.
export default function MoveMoneyForm() {
  const router = useRouter();
  const { data, error } = useSale();
  const { market } = useMarket();
  const save = useHttp();
  const idempotencyHeaders = useIdempotencyKey();
  const [formError, setFormError] = useState<string | null>(null);

  if (!data || !market) return error ? <FormError message={error} /> : <LoadingState message={salesContent.loadingSale} shape={LoadingShape.Form} />;
  const { sale } = data;
  const money = (minor: number) => formatMoney(minor, sale.currency, market.locale);
  const withMoney = sale.instalments.filter((row) => row.paidMinor > 0);
  const owing = sale.instalments.filter((row) => row.owedMinor > 0);

  const handleSubmit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const fromInstalmentId = formText(form, "fromInstalmentId");
    const toInstalmentId = formText(form, "toInstalmentId");
    const amountMinor = toMinorUnits(formText(form, "amount"), sale.currency);
    const reason = formText(form, "reason");
    const problem =
      !fromInstalmentId || !toInstalmentId || fromInstalmentId === toInstalmentId
        ? salesContent.chooseBoth
        : amountMinor === null || amountMinor < 1
          ? salesContent.badAmount
          : !reason
            ? salesContent.needReason
            : null;
    setFormError(problem);
    if (problem) return;
    const body = { fromInstalmentId, toInstalmentId, amountMinor, reason };
    save.sendHttpRequest({
      requestConfig: { url: saleReallocateApi(sale.id), method: HttpMethod.Post, body, headers: idempotencyHeaders(body) },
      successRes: () => router.push(salePage(sale.id)),
    });
  };

  return (
    <>
      <Link href={salePage(sale.id)} className="mb-3 inline-flex min-h-11 items-center text-c14 font-inter-600 text-c1a5c48 underline underline-offset-4">
        {salesContent.back(salesCardContent.saleTitle(sale.unit.label))}
      </Link>
      <PageHeader title={salesContent.moveTitle} description={salesContent.moveDescription} />
      {withMoney.length === 0 ? (
        <p className="text-c14 text-c5b6b80">{salesContent.nothingToMove}</p>
      ) : (
        <form onSubmit={handleSubmit} aria-label={salesContent.moveTitle} className="flex max-w-2xl flex-col gap-5 rounded-c12 border border-ce2e8f0 bg-cffffff p-4 shadow-card sm:p-6" noValidate>
          <FormError message={formError ?? save.error} />
          <p className="text-c16 text-c0f172a">
            {salesCardContent.saleTitle(sale.unit.label)} · {sale.estate.name} · {sale.buyer.name}
          </p>
          <div className="grid gap-5 sm:grid-cols-2">
            <Select
              label={salesContent.moveFrom}
              name="fromInstalmentId"
              defaultValue=""
              options={[{ value: "", label: salesContent.chooseInstalment }, ...withMoney.map((row) => ({ value: row.id, label: salesContent.moveFromOption(instalmentName(row), money(row.paidMinor)) }))]}
            />
            <Select
              label={salesContent.moveTo}
              name="toInstalmentId"
              defaultValue=""
              options={[{ value: "", label: salesContent.chooseInstalment }, ...owing.map((row) => ({ value: row.id, label: salesContent.moveToOption(instalmentName(row), money(row.owedMinor)) }))]}
            />
          </div>
          <Input label={salesContent.moveAmount(sale.currency)} placeholder={placeholders.amount} name="amount" inputMode="decimal" autoComplete="off" className="tabular-nums" required />
          <TextArea label={salesContent.moveReason} placeholder={placeholders.moveReason} name="reason" maxLength={500} rows={2} required />
          <div className="grid grid-cols-1 gap-2 sm:flex">
            <Button type="submit" isLoading={save.isLoading}>
              {salesContent.saveMove}
            </Button>
            <Button variant={ButtonVariant.Secondary} onClick={() => router.push(salePage(sale.id))}>
              {salesContent.cancel}
            </Button>
          </div>
        </form>
      )}
    </>
  );
}
