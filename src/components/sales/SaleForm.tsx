"use client";

import { SubmitEvent, useEffect, useMemo, useState } from "react";
import Link from "@/components/shared/PageLink";
import { useRouter } from "next/navigation";
import { useSelector } from "react-redux";
import TermsFields from "@/components/sales/TermsFields";
import SchedulePreview from "@/components/sales/SchedulePreview";
import Button from "@/components/shared/Button";
import FormError from "@/components/shared/FormError";
import Input from "@/components/shared/Input";
import LoadingState from "@/components/shared/LoadingState";
import MissingStep from "@/components/shared/MissingStep";
import PageHeader from "@/components/shared/PageHeader";
import Select from "@/components/shared/Select";
import { useBuyer } from "@/hooks/useBuyer";
import { useHttp } from "@/hooks/useHttp";
import { forgetIdempotencyKey, useIdempotencyKey } from "@/hooks/useIdempotencyKey";
import { useMarket } from "@/hooks/useMarket";
import { buyerPage } from "@/constants/buyer";
import { ROUTES } from "@/constants/auth";
import { ESTATE_API, estateAddPlotsPage } from "@/constants/estate";
import { SALE_API, UNIT_FILTER_FROM, salePage } from "@/constants/sale";
import { salesContent } from "@/resources/sales";
import { unitSearchKey } from "@/resources/units";
import { RootState } from "@/store/redux";
import { PublicEstate } from "@/types/estate";
import { PublicUnit } from "@/types/unit";
import { houseSummary } from "@/utils/house";
import { BuyerSalesData, PublicSale, SalePreview, TermsBody } from "@/types/sale";
import { formText } from "@/utils/auth";
import { addMonthsToDate, todayInZone } from "@/utils/format";
import { formatMoney, fromMinorUnits, toMinorUnits } from "@/utils/money";
import { readTerms } from "@/utils/terms";
import { ButtonVariant, EstateStatus, HttpMethod, UnitStatus, LoadingShape } from "@/utils/enum";
import { placeholders } from "@/resources/placeholders";
import { salesCardContent } from "@/resources/salesCard";

// /buyers/[id]/sales/new: an Owner/Admin records a sale on a phone. Estate,
// then an available unit, the agreed price, how they pay and the dates;
// "Show the schedule" previews it (nothing saved); Save records it. Any
// change after the preview hides it until it is shown again.
export default function SaleForm() {
  const router = useRouter();
  const { buyer, error: buyerError } = useBuyer();
  const { market, error: marketError } = useMarket();
  const timezone = useSelector((state: RootState) => state.auth.organization?.timezone) ?? "UTC";
  const { sendHttpRequest: sendEstatesRequest, error: estatesError } = useHttp();
  const { sendHttpRequest: sendUnitsRequest, error: unitsError, isLoading: unitsIsLoading } = useHttp();
  const previewRequest = useHttp();
  const saveRequest = useHttp();
  // Kept across a reload (A1): the same sale sent again is answered from
  // the first, never recorded twice.
  const keyName = `sale:${buyer?.id ?? "new"}`;
  const idempotencyHeaders = useIdempotencyKey(keyName);
  const recheck = useHttp();
  const [rechecked, setRechecked] = useState<{ unitLabel: string; sale?: PublicSale } | null>(null);

  const [estates, setEstates] = useState<PublicEstate[] | null>(null);
  // Where plots can be added when no estate has one to sell.
  const [firstEstate, setFirstEstate] = useState<PublicEstate | null>(null);
  const [estateId, setEstateId] = useState("");
  const [units, setUnits] = useState<PublicUnit[]>([]);
  const [unitFilter, setUnitFilter] = useState("");
  const [unitId, setUnitId] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [preview, setPreview] = useState<{ body: Record<string, unknown>; result: SalePreview } | null>(null);
  const [applyUnapplied, setApplyUnapplied] = useState(true);

  const today = todayInZone(timezone);

  // Active estates with an available unit.
  useEffect(() => {
    sendEstatesRequest({
      requestConfig: { url: ESTATE_API.ESTATES, method: HttpMethod.Get },
      successRes: (res) => {
        const active = (res.data.data.estates as PublicEstate[]).filter((estate) => estate.status === EstateStatus.Active);
        const open = active.filter((estate) => (estate.summary?.units.available ?? 0) > 0);
        setFirstEstate(active[0] ?? null);
        setEstates(open);
        if (open.length === 1) setEstateId(open[0].id);
      },
    });
  }, [sendEstatesRequest]);

  useEffect(() => {
    if (!estateId) return;
    sendUnitsRequest({
      requestConfig: { url: ESTATE_API.UNITS, method: HttpMethod.Get, params: { estateId, status: UnitStatus.Available } },
      successRes: (res) => setUnits(res.data.data.units as PublicUnit[]),
    });
  }, [sendUnitsRequest, estateId]);

  const shownUnits = useMemo(() => {
    const key = unitSearchKey(unitFilter);
    return key ? units.filter((unit) => unitSearchKey(unit.label).includes(key) || unit.id === unitId) : units;
  }, [units, unitFilter, unitId]);
  const unit = units.find((row) => row.id === unitId);

  if (!buyer || !market || estates === null) {
    const failed = buyerError ?? marketError ?? estatesError;
    return failed ? <FormError message={failed} /> : <LoadingState message={salesContent.loadingOptions} shape={LoadingShape.Form} />;
  }
  const currency = market.currency;
  const locale = market.locale;

  // The request the form describes, or a problem in words.
  const readForm = (form: HTMLFormElement): { problem: string } | { body: Record<string, unknown> } => {
    const data = new FormData(form);
    if (!unitId) return { problem: salesContent.chooseAUnit };
    const priceMinor = toMinorUnits(formText(data, "price"), currency);
    if (priceMinor === null || priceMinor < 1) return { problem: salesContent.badPrice };
    const saleDate = formText(data, "saleDate");
    const firstDueDate = formText(data, "firstDueDate");
    if (!saleDate || !firstDueDate) return { problem: salesContent.chooseADate };
    const terms = readTerms(data, currency);
    if ("problem" in terms) return terms;
    const body: Record<string, unknown> & TermsBody = { buyerId: buyer.id, unitId, saleDate, firstDueDate, ...terms.body };
    // Only an agreed price that differs from the list price is sent.
    if (priceMinor !== unit?.priceMinor) body.priceMinor = priceMinor;
    return { body };
  };

  const showSchedule = (form: HTMLFormElement) => {
    const read = readForm(form);
    setFormError("problem" in read ? read.problem : null);
    if ("problem" in read) return;
    previewRequest.sendHttpRequest({
      requestConfig: { url: SALE_API.PREVIEW, method: HttpMethod.Post, body: read.body },
      successRes: (res) => {
        const result = res.data.data.preview as SalePreview;
        setPreview({ body: read.body, result });
        setApplyUnapplied(result.unappliedMinor > 0);
      },
    });
  };

  const handleSubmit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!preview) return showSchedule(event.currentTarget);
    const body: Record<string, unknown> = { ...preview.body, applyUnapplied: preview.result.unappliedMinor > 0 && applyUnapplied };
    const buyerId = String(body.buyerId);
    setRechecked(null);
    saveRequest.sendHttpRequest({
      requestConfig: { url: SALE_API.SALES, method: HttpMethod.Post, body, headers: idempotencyHeaders(body) },
      successRes: (res) => {
        forgetIdempotencyKey(keyName);
        router.push(salePage(res.data.data.sale.id as string));
      },
      // No answer in time: it may have been saved. Read the buyer's sales
      // again and show whether this unit's sale is there (A1).
      onTimeout: () =>
        recheck.sendHttpRequest({
          requestConfig: { url: SALE_API.SALES, method: HttpMethod.Get, params: { buyerId } },
          successRes: (res) => {
            const sales = (res.data.data as BuyerSalesData).sales;
            const sale = sales.find((item) => item.isActive && item.unit.id === body.unitId);
            setRechecked({ unitLabel: sale?.unit.label ?? units.find((unit) => unit.id === body.unitId)?.label ?? "", sale });
          },
        }),
    });
  };

  const lines =
    preview?.result.instalments.map((line) => ({
      key: String(line.sequence),
      label: line.sequence === 0 ? salesCardContent.deposit : salesCardContent.instalment(line.sequence),
      dueDate: line.dueDate,
      amountMinor: line.amountDueMinor,
    })) ?? [];

  return (
    <>
      <Link href={buyerPage(buyer.id)} className="mb-3 inline-flex min-h-11 items-center text-c14 font-inter-600 text-c1a5c48 underline underline-offset-4">
        {salesContent.back(buyer.name)}
      </Link>
      <PageHeader title={salesContent.newTitle} description={salesContent.newDescription(buyer.name)} />
      {estates.length === 0 ? (
        <MissingStep
          message={firstEstate ? salesContent.noAvailable : salesContent.noEstates}
          href={firstEstate ? estateAddPlotsPage(firstEstate.id) : ROUTES.ESTATE_NEW}
          label={firstEstate ? salesContent.addPlots : salesContent.addEstate}
        />
      ) : (
        <form
          onSubmit={handleSubmit}
          onChange={() => preview && setPreview(null)}
          aria-label={salesContent.newTitle}
          className="flex max-w-2xl flex-col gap-5 rounded-c12 border border-ce2e8f0 bg-cffffff p-4 shadow-card sm:p-6"
          noValidate
        >
          <FormError message={formError ?? previewRequest.error ?? saveRequest.error ?? unitsError} />
          {rechecked && (
            <section aria-label={salesContent.recheckTitle} className="flex flex-col gap-2 rounded-c12 border border-ce2e8f0 bg-cf8fafc p-4">
              <h2 className="text-c16 font-inter-700 text-c0f172a">{salesContent.recheckTitle}</h2>
              {rechecked.sale ? (
                <p className="flex flex-wrap items-center justify-between gap-3 text-c14 text-c0f172a">
                  {salesContent.recheckFound(rechecked.unitLabel)}
                  <Link href={salePage(rechecked.sale.id)} className="inline-flex min-h-12 items-center px-2 font-inter-600 text-c1a5c48 underline underline-offset-4">
                    {salesContent.openSale}
                  </Link>
                </p>
              ) : (
                <p className="text-c14 text-c5b6b80">{salesContent.recheckNone}</p>
              )}
            </section>
          )}
          <Select
            label={salesContent.estate}
            name="estateId"
            value={estateId}
            onChange={(event) => {
              setEstateId(event.target.value);
              setUnitId("");
              setUnits([]);
              setUnitFilter("");
            }}
            options={[{ value: "", label: salesContent.chooseEstate }, ...estates.map((estate) => ({ value: estate.id, label: estate.name }))]}
          />
          {estateId && (
            <>
              {units.length > UNIT_FILTER_FROM && (
                <Input label={salesContent.unitFilter} placeholder={placeholders.unitSearch} name="unitFilter" value={unitFilter} onChange={(event) => setUnitFilter(event.target.value)} hint={salesContent.unitFilterHint} autoComplete="off" />
              )}
              {unitsIsLoading && units.length === 0 ? (
                <p className="text-c14 text-c5b6b80">{salesContent.loadingOptions}</p>
              ) : units.length === 0 ? (
                <p className="text-c14 text-c334155">{salesContent.noUnits}</p>
              ) : (
                <Select
                  label={salesContent.unit}
                  name="unitId"
                  value={unitId}
                  onChange={(event) => setUnitId(event.target.value)}
                  options={[
                    { value: "", label: salesContent.chooseUnit },
                    ...shownUnits.map((row) => ({ value: row.id, label: salesContent.unitOption(row.label, formatMoney(row.priceMinor, row.currency, locale), row.house?.bedrooms) })),
                  ]}
                />
              )}
            </>
          )}
          {unit && (
            <>
              {unit.house && <p className="-mt-2 text-c14 text-c334155">{salesContent.unitDetails(houseSummary(unit.house, locale))}</p>}
              {/* Keyed: choosing another unit starts from its list price. */}
              <Input
                key={unit.id}
                label={salesContent.agreedPrice(currency)} placeholder={placeholders.price}
                name="price"
                inputMode="decimal"
                autoComplete="off"
                className="tabular-nums"
                defaultValue={fromMinorUnits(unit.priceMinor, unit.currency)}
                hint={salesContent.priceHint}
                required
              />
              <TermsFields key={estateId} estateId={estateId} market={market} />
              <div className="grid gap-5 sm:grid-cols-2">
                <Input label={salesContent.saleDate} name="saleDate" type="date" defaultValue={today} className="tabular-nums" required />
                <Input label={salesContent.firstDueDate} name="firstDueDate" type="date" defaultValue={addMonthsToDate(today, 1)} hint={salesContent.firstDueHint} className="tabular-nums" required />
              </div>
            </>
          )}

          {preview && (
            <section aria-labelledby="sale-preview" className="flex flex-col gap-3">
              <h2 id="sale-preview" className="text-c18 font-inter-700 text-c0f172a">
                {salesContent.previewTitle}
              </h2>
              <p className="text-c14 text-c5b6b80">{preview.result.terms.name}</p>
              <SchedulePreview lines={lines} currency={preview.result.currency} locale={locale} totalLabel={salesContent.total} />
              {preview.result.unappliedMinor > 0 && (
                <label className="flex min-h-11 items-start gap-3 rounded-c12 border border-ce2e8f0 bg-cf8fafc p-3 text-c14 text-c0f172a">
                  <input type="checkbox" className="mt-0.5 size-5 shrink-0 accent-c1a5c48" checked={applyUnapplied} onChange={(event) => {
                      // Part of the saved request, not of the previewed one.
                      event.stopPropagation();
                      setApplyUnapplied(event.target.checked);
                    }}
                  />
                  <span>
                    <span className="block font-inter-600">{salesContent.applyUnapplied(formatMoney(preview.result.unappliedMinor, preview.result.currency, locale))}</span>
                    <span className="block text-c5b6b80">{salesContent.applyUnappliedHint}</span>
                  </span>
                </label>
              )}
              <p className="text-c14 text-c5b6b80">{salesContent.previewNote}</p>
            </section>
          )}

          {unit && (
            <div className="grid grid-cols-1 gap-2 sm:flex">
              {preview ? (
                <Button type="submit" isLoading={saveRequest.isLoading}>
                  {salesContent.save}
                </Button>
              ) : (
                <Button type="submit" isLoading={previewRequest.isLoading}>
                  {salesContent.preview}
                </Button>
              )}
              <Button variant={ButtonVariant.Secondary} onClick={() => router.push(buyerPage(buyer.id))}>
                {salesContent.cancel}
              </Button>
            </div>
          )}
        </form>
      )}
    </>
  );
}
