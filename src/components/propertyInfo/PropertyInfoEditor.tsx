"use client";

import { SubmitEvent, useEffect, useState } from "react";
import HouseFields from "@/components/units/HouseFields";
import { emptyHouse, HouseProblem } from "@/utils/house";
import Button from "@/components/shared/Button";
import EditorRows from "@/components/propertyInfo/EditorRows";
import PhotoEditor from "@/components/propertyInfo/PhotoEditor";
import FormError from "@/components/shared/FormError";
import Input from "@/components/shared/Input";
import Select from "@/components/shared/Select";
import TextArea from "@/components/shared/TextArea";
import { useHttp } from "@/hooks/useHttp";
import { propertyInfoApi } from "@/constants/estate";
import { UNIT_TYPE_LABELS, unitsContent } from "@/resources/units";
import { depositText, instalmentText } from "@/resources/paymentPlans";
import {
  editorContent,
  FEE_TIMING_LABELS,
  INFRASTRUCTURE_STATUS_LABELS,
  propertyInfoContent,
  SECTION_LABELS,
  TITLE_STATUS_LABELS,
  WEEKDAY_LABELS,
} from "@/resources/propertyInfo";
import { EditorState, PropertyInfoEditorProps } from "@/types/propertyInfo";
import { editorAnchor, fromEditor, toEditor } from "@/utils/propertyInfo";
import { ButtonVariant, FeeTiming, HttpMethod, InfrastructureStatus, TitleDocumentStatus, UnitType, Weekday } from "@/utils/enum";
import { placeholders } from "@/resources/placeholders";

const options = <T extends string>(labels: Record<T, string>) => (Object.keys(labels) as T[]).map((value) => ({ value, label: labels[value] }));

// Rows in each section, as limited by the API (07 §3).
const LIMITS = { prices: 50, paymentPlans: 20, titleDocuments: 20, infrastructure: 30, approvedOffers: 20, faqs: 50, included: 30, extraFees: 20, videos: 10 };

type ListKey = keyof typeof LIMITS;

// Edits a draft section by section; Save sends the whole content.
export default function PropertyInfoEditor({ draft, market, plans, onSaved, onCancel, focusSection }: PropertyInfoEditorProps) {
  const { sendHttpRequest, isLoading, error } = useHttp();
  const [state, setState] = useState<EditorState>(() => toEditor(draft.content));
  const [formError, setFormError] = useState<string | null>(null);
  const currency = market.currency;
  const titleOptions = [...market.titleDocuments.map((document) => ({ value: document.code, label: document.label }))];
  const planOptions = [{ value: "", label: editorContent.choosePlan }, ...plans.map((plan) => ({ value: plan.id, label: plan.name }))];

  // Change one field of one row.
  const setRow = <K extends ListKey>(key: K, index: number, patch: Partial<EditorState[K][number]>) =>
    setState((current) => ({ ...current, [key]: current[key].map((row, at) => (at === index ? { ...row, ...patch } : row)) }));
  const addRow = <K extends ListKey>(key: K, row: EditorState[K][number]) => setState((current) => ({ ...current, [key]: [...current[key], row] }));
  const removeRow = (key: ListKey, index: number) => setState((current) => ({ ...current, [key]: current[key].filter((_, at) => at !== index) }));
  const setInspection = (patch: Partial<EditorState["inspection"]>) => setState((current) => ({ ...current, inspection: { ...current.inspection, ...patch } }));

  // Picking a plan fills in a plain description to start from.
  const choosePlan = (index: number, id: string) => {
    const plan = plans.find((item) => item.id === id);
    const summary = plan ? `${depositText(plan, market.locale)} deposit, then ${instalmentText(plan, market.locale).toLowerCase()}` : "";
    setRow("paymentPlans", index, { paymentPlanId: id, ...(summary && !state.paymentPlans[index].summary && { summary }) });
  };

  // Opened from a missing item: go to that section, its first field focused.
  useEffect(() => {
    if (!focusSection) return;
    const section = document.getElementById(editorAnchor(focusSection));
    section?.scrollIntoView({ block: "start" });
    section?.querySelector<HTMLElement>("input, textarea, select, button")?.focus({ preventScroll: true });
  }, [focusSection]);

  const handleSubmit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const result = fromEditor(state, market);
    if ("badPriceRow" in result) {
      setFormError(propertyInfoContent.badPrice(result.badPriceRow));
      return;
    }
    if ("badHouseRow" in result) {
      setFormError(propertyInfoContent.badHouse(result.badHouseRow, result.problem === HouseProblem.BadNumber ? unitsContent.house.badNumber : unitsContent.house.needsCompletion));
      return;
    }
    if ("badFeeRow" in result) {
      setFormError(propertyInfoContent.badFee(result.badFeeRow));
      return;
    }
    if ("feesAndNone" in result) {
      setFormError(propertyInfoContent.feesAndNone);
      return;
    }
    if ("badVideoRow" in result) {
      setFormError(editorContent.badVideo(result.badVideoRow));
      return;
    }
    setFormError(null);
    sendHttpRequest({ requestConfig: { url: propertyInfoApi(draft.id), method: HttpMethod.Patch, body: result }, successRes: onSaved });
  };

  const rows = (key: ListKey, labels: { add: string; row: (n: number) => string; hint: string }, add: () => void, row: (index: number) => React.ReactNode) => (
    <EditorRows
      id={editorAnchor(key)}
      title={SECTION_LABELS[key]}
      hint={labels.hint}
      count={state[key].length}
      max={LIMITS[key]}
      addLabel={labels.add}
      rowLabel={labels.row}
      onAdd={add}
      onRemove={(index) => removeRow(key, index)}
    >
      {row}
    </EditorRows>
  );

  const title = propertyInfoContent.editorTitle(draft.version);

  return (
    <form onSubmit={handleSubmit} aria-label={title} className="flex flex-col gap-5 rounded-c12 border border-c1a5c48 bg-cffffff p-4 shadow-card sm:p-6" noValidate>
      <h2 className="text-c18 font-inter-700 text-c0f172a">{title}</h2>
      <FormError message={formError ?? error} />

      {rows(
        "prices",
        editorContent.prices,
        () => addRow("prices", { unitType: UnitType.Plot, sizeLabel: "", house: emptyHouse(), price: "", note: "" }),
        (index) => (
          <>
            <div className="grid gap-4 sm:grid-cols-3">
              <Select
                label={editorContent.unitType}
                value={state.prices[index].unitType}
                onChange={(event) => setRow("prices", index, { unitType: event.target.value as UnitType })}
                options={options(UNIT_TYPE_LABELS)}
              />
              <Input
                label={editorContent.sizeLabel} placeholder={placeholders.sizeLabel}
                value={state.prices[index].sizeLabel}
                onChange={(event) => setRow("prices", index, { sizeLabel: event.target.value })}
                maxLength={60}
              />
              <Input
                label={editorContent.price(currency)} placeholder={placeholders.price}
                value={state.prices[index].price}
                onChange={(event) => setRow("prices", index, { price: event.target.value })}
                inputMode="decimal"
                className="tabular-nums"
                autoComplete="off"
              />
            </div>
            <Input label={editorContent.note} placeholder={placeholders.note} value={state.prices[index].note} onChange={(event) => setRow("prices", index, { note: event.target.value })} maxLength={300} />
            <HouseFields unitType={state.prices[index].unitType} value={state.prices[index].house} onChange={(house) => setRow("prices", index, { house })} />
          </>
        )
      )}

      {rows(
        "paymentPlans",
        editorContent.paymentPlans,
        () => addRow("paymentPlans", { paymentPlanId: "", summary: "" }),
        (index) => (
          <>
            <Select label={editorContent.plan} value={state.paymentPlans[index].paymentPlanId} onChange={(event) => choosePlan(index, event.target.value)} options={planOptions} />
            <Input
              label={editorContent.summary} placeholder={placeholders.propertySummary}
              value={state.paymentPlans[index].summary}
              onChange={(event) => setRow("paymentPlans", index, { summary: event.target.value })}
              maxLength={300}
            />
          </>
        )
      )}

      {rows(
        "titleDocuments",
        editorContent.titleDocuments,
        () => addRow("titleDocuments", { type: market.titleDocuments[0]?.code ?? "", status: TitleDocumentStatus.Obtained, note: "" }),
        (index) => (
          <>
            <div className="grid gap-4 sm:grid-cols-2">
              <Select
                label={editorContent.documentType}
                value={state.titleDocuments[index].type}
                onChange={(event) => setRow("titleDocuments", index, { type: event.target.value })}
                options={titleOptions}
              />
              <Select
                label={editorContent.documentStatus}
                value={state.titleDocuments[index].status}
                onChange={(event) => setRow("titleDocuments", index, { status: event.target.value as TitleDocumentStatus })}
                options={options(TITLE_STATUS_LABELS)}
              />
            </div>
            <Input
              label={editorContent.note} placeholder={placeholders.note}
              value={state.titleDocuments[index].note}
              onChange={(event) => setRow("titleDocuments", index, { note: event.target.value })}
              maxLength={300}
            />
          </>
        )
      )}

      {rows(
        "infrastructure",
        editorContent.infrastructure,
        () => addRow("infrastructure", { item: "", status: InfrastructureStatus.Done, note: "" }),
        (index) => (
          <>
            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                label={editorContent.item} placeholder={placeholders.propertyItem}
                value={state.infrastructure[index].item}
                onChange={(event) => setRow("infrastructure", index, { item: event.target.value })}
                maxLength={120}
              />
              <Select
                label={editorContent.itemStatus}
                value={state.infrastructure[index].status}
                onChange={(event) => setRow("infrastructure", index, { status: event.target.value as InfrastructureStatus })}
                options={options(INFRASTRUCTURE_STATUS_LABELS)}
              />
            </div>
            <Input
              label={editorContent.note} placeholder={placeholders.note}
              value={state.infrastructure[index].note}
              onChange={(event) => setRow("infrastructure", index, { note: event.target.value })}
              maxLength={300}
            />
          </>
        )
      )}

      {rows(
        "included",
        editorContent.included,
        () => addRow("included", { item: "" }),
        (index) => (
          <Input
            label={editorContent.includedItem}
            placeholder={placeholders.includedItem}
            value={state.included[index].item}
            onChange={(event) => setRow("included", index, { item: event.target.value })}
            maxLength={120}
          />
        )
      )}

      {rows(
        "extraFees",
        editorContent.extraFees,
        () => addRow("extraFees", { name: "", amount: "", whenPaid: FeeTiming.WithDocuments, note: "" }),
        (index) => (
          <>
            <div className="grid gap-4 sm:grid-cols-3">
              <Input label={editorContent.feeName} placeholder={placeholders.feeName} value={state.extraFees[index].name} onChange={(event) => setRow("extraFees", index, { name: event.target.value })} maxLength={80} />
              <Input
                label={editorContent.feeAmount(currency)}
                placeholder={placeholders.feeAmount}
                value={state.extraFees[index].amount}
                onChange={(event) => setRow("extraFees", index, { amount: event.target.value })}
                inputMode="decimal"
                className="tabular-nums"
                autoComplete="off"
              />
              <Select
                label={editorContent.whenPaid}
                value={state.extraFees[index].whenPaid}
                onChange={(event) => setRow("extraFees", index, { whenPaid: event.target.value as FeeTiming })}
                options={options(FEE_TIMING_LABELS)}
              />
            </div>
            <Input label={editorContent.note} placeholder={placeholders.note} value={state.extraFees[index].note} onChange={(event) => setRow("extraFees", index, { note: event.target.value })} maxLength={300} />
          </>
        )
      )}
      <label className="-mt-2 inline-flex min-h-11 items-center gap-3 text-c14 text-c0f172a">
        <input
          type="checkbox"
          className="size-5 accent-c1a5c48"
          checked={state.noExtraFees}
          onChange={(event) => setState((current) => ({ ...current, noExtraFees: event.target.checked }))}
        />
        {editorContent.noExtraFees}
      </label>

      <fieldset id={editorAnchor("inspection")} className="flex scroll-mt-24 flex-col gap-4 border-t border-cf1f5f9 pt-5">
        <legend className="text-c16 font-inter-700 text-c0f172a">{SECTION_LABELS.inspection}</legend>
        <div role="group" aria-label={editorContent.inspectionDays} className="flex flex-col gap-2">
          <p className="text-c14 font-inter-500 text-c0f172a">{editorContent.inspectionDays}</p>
          <div className="flex flex-wrap gap-2">
            {Object.values(Weekday).map((day) => (
              <label
                key={day}
                className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-c12 border border-ce2e8f0 bg-cffffff px-3 text-c14 text-c334155 has-checked:border-c1a5c48 has-checked:bg-ce6f0ec has-checked:text-c0f172a"
              >
                <input
                  type="checkbox"
                  className="size-4 accent-c1a5c48"
                  checked={state.inspection.days.includes(day)}
                  onChange={(event) =>
                    setInspection({
                      days: event.target.checked
                        ? Object.values(Weekday).filter((item) => item === day || state.inspection.days.includes(item))
                        : state.inspection.days.filter((item) => item !== day),
                    })
                  }
                />
                {WEEKDAY_LABELS[day]}
              </label>
            ))}
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Input
            label={editorContent.inspectionTimes} placeholder={placeholders.inspectionTimes}
            value={state.inspection.times}
            onChange={(event) => setInspection({ times: event.target.value })}
            maxLength={120}
          />
          <Input label={editorContent.meetingPoint} placeholder={placeholders.meetingPoint} value={state.inspection.meetingPoint} onChange={(event) => setInspection({ meetingPoint: event.target.value })} maxLength={300} />
        </div>
        <label className="inline-flex min-h-11 items-center gap-3 text-c14 text-c0f172a">
          <input
            type="checkbox"
            className="size-5 accent-c1a5c48"
            checked={state.inspection.videoAvailable}
            onChange={(event) => setInspection({ videoAvailable: event.target.checked })}
          />
          {editorContent.videoAvailable}
        </label>
      </fieldset>

      {rows(
        "approvedOffers",
        editorContent.approvedOffers,
        () => addRow("approvedOffers", { code: "", description: "", validUntil: "" }),
        (index) => (
          <>
            <Input
              label={editorContent.offerDescription} placeholder={placeholders.offer}
              value={state.approvedOffers[index].description}
              onChange={(event) => setRow("approvedOffers", index, { description: event.target.value })}
              maxLength={300}
            />
            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                label={editorContent.offerCode} placeholder={placeholders.offerCode}
                value={state.approvedOffers[index].code}
                onChange={(event) => setRow("approvedOffers", index, { code: event.target.value })}
                maxLength={40}
              />
              <Input
                label={editorContent.validUntil}
                type="date"
                value={state.approvedOffers[index].validUntil}
                onChange={(event) => setRow("approvedOffers", index, { validUntil: event.target.value })}
              />
            </div>
          </>
        )
      )}

      <fieldset id={editorAnchor("requiredQuestions")} className="flex scroll-mt-24 flex-col gap-3 border-t border-cf1f5f9 pt-5">
        <legend className="text-c16 font-inter-700 text-c0f172a">{editorContent.requiredQuestions}</legend>
        <p className="-mt-1 text-c14 text-c5b6b80">{editorContent.requiredQuestionsHint}</p>
        {market.buyerQuestions.map((question) => (
          <TextArea
            key={question.key}
            label={question.question}
            placeholder={placeholders.answer}
            value={state.requiredAnswers[question.key] ?? ""}
            onChange={(event) => setState((current) => ({ ...current, requiredAnswers: { ...current.requiredAnswers, [question.key]: event.target.value } }))}
            maxLength={2000}
            rows={2}
          />
        ))}
      </fieldset>

      {rows(
        "faqs",
        editorContent.faqs,
        () => addRow("faqs", { question: "", answer: "" }),
        (index) => (
          <>
            <Input label={editorContent.question} placeholder={placeholders.question} value={state.faqs[index].question} onChange={(event) => setRow("faqs", index, { question: event.target.value })} maxLength={300} />
            <TextArea
              label={editorContent.answer} placeholder={placeholders.answer}
              value={state.faqs[index].answer}
              onChange={(event) => setRow("faqs", index, { answer: event.target.value })}
              maxLength={2000}
              rows={3}
            />
          </>
        )
      )}

      <div id={editorAnchor("locationDescription")} className="scroll-mt-24 border-t border-cf1f5f9 pt-5">
        <TextArea
          label={editorContent.locationDescription} placeholder={placeholders.locationDescription}
          hint={editorContent.locationDescriptionHint}
          value={state.locationDescription}
          onChange={(event) => setState((current) => ({ ...current, locationDescription: event.target.value }))}
          maxLength={2000}
          rows={4}
        />
      </div>

      <PhotoEditor estateId={draft.estateId} photos={state.photos} onChange={(photos) => setState((current) => ({ ...current, photos }))} />

      {rows(
        "videos",
        editorContent.videos,
        () => addRow("videos", { url: "", title: "" }),
        (index) => (
          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label={editorContent.videoUrl}
              placeholder={placeholders.videoUrl}
              type="url"
              inputMode="url"
              autoComplete="off"
              value={state.videos[index].url}
              onChange={(event) => setRow("videos", index, { url: event.target.value })}
              maxLength={500}
            />
            <Input
              label={editorContent.videoTitle}
              placeholder={placeholders.videoTitle}
              value={state.videos[index].title}
              onChange={(event) => setRow("videos", index, { title: event.target.value })}
              maxLength={120}
            />
          </div>
        )
      )}

      <div className="sticky bottom-0 -mx-4 grid grid-cols-2 gap-2 border-t border-ce2e8f0 bg-cffffff px-4 py-3 sm:static sm:mx-0 sm:flex sm:border-0 sm:p-0">
        <Button type="submit" isLoading={isLoading}>
          {propertyInfoContent.save}
        </Button>
        <Button variant={ButtonVariant.Secondary} onClick={onCancel}>
          {propertyInfoContent.cancel}
        </Button>
      </div>
    </form>
  );
}
