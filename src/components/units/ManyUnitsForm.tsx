"use client";

import { SubmitEvent, useState } from "react";
import Button from "@/components/shared/Button";
import ChoiceButtons from "@/components/shared/ChoiceButtons";
import FormError from "@/components/shared/FormError";
import PastedPlotsFields from "@/components/units/PastedPlotsFields";
import PlotGroupFields from "@/components/units/PlotGroupFields";
import { useHttp } from "@/hooks/useHttp";
import { unitsManyApi } from "@/constants/estate";
import { manyUnitsContent } from "@/resources/manyUnits";
import { setupContent } from "@/resources/setup";
import { unitsContent } from "@/resources/units";
import { ManyUnitsDraft, PlotGroupDraft } from "@/types/plotNumbers";
import { ManyUnitsFormProps } from "@/types/unit";
import { ButtonVariant, HttpMethod, ManyUnitsWay, UnitType } from "@/utils/enum";
import { emptyGroup, emptyManyUnits, manyUnitsCount, manyUnitsToSave, MAX_GROUPS } from "@/utils/manyUnits";

const WAYS = [
  { value: ManyUnitsWay.Typed, label: manyUnitsContent.typed },
  { value: ManyUnitsWay.Pasted, label: manyUnitsContent.pasted },
];

// Many plots in one save (doc 19 §A4): on the Units screen and in setup, the
// same form and the same request. All of them are saved, or none.
export default function ManyUnitsForm({ estateId, market, onSaved, onCancel, setup }: ManyUnitsFormProps) {
  const { sendHttpRequest, isLoading, error, setError } = useHttp();
  const [draft, setDraft] = useState<ManyUnitsDraft>(() => setup?.kept ?? emptyManyUnits(market));
  const [problem, setProblem] = useState<string | null>(null);

  const change = (next: ManyUnitsDraft) => {
    setDraft(next);
    setup?.onKeep(next);
    setProblem(null);
    setError(null);
  };
  const setGroup = (index: number, group: PlotGroupDraft) => change({ ...draft, groups: draft.groups.map((one, at) => (at === index ? group : one)) });

  const handleSubmit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const ready = manyUnitsToSave(draft, market);
    if ("problem" in ready) {
      setError(null);
      setProblem(ready.problem);
      return;
    }
    setProblem(null);
    sendHttpRequest({
      requestConfig: { url: unitsManyApi, method: HttpMethod.Post, body: { estateId, units: ready.units } },
      successRes: () => (setup ? setup.onSaved() : onSaved?.(ready.units.length)),
      errorRes: (res) => {
        if (res.status === 409) setup?.onUnsure();
      },
      onTimeout: setup?.onUnsure,
    });
  };

  const typed = draft.way === ManyUnitsWay.Typed;
  const count = manyUnitsCount(draft, market.currency);
  const type = typed ? (draft.groups.every((group) => group.type === draft.groups[0].type) ? draft.groups[0].type : UnitType.Other) : draft.pastedType;

  return (
    <form onSubmit={handleSubmit} aria-label={manyUnitsContent.title} className="flex flex-col gap-5 rounded-c12 border border-c1a5c48 bg-cffffff p-4 shadow-card sm:p-6" noValidate>
      {setup ? (
        <p className="text-c14 text-c5b6b80">{setupContent.priceDoubt}</p>
      ) : (
        <div>
          <h3 className="text-c18 font-inter-700 text-c0f172a">{manyUnitsContent.title}</h3>
          <p className="mt-1 text-c14 text-c5b6b80">{manyUnitsContent.intro}</p>
        </div>
      )}
      <ChoiceButtons label={manyUnitsContent.way} labelHidden name="many-units-way" value={draft.way} options={WAYS} onChange={(way) => change({ ...draft, way })} />
      {typed ? (
        <>
          {draft.groups.map((group, index) => (
            <PlotGroupFields
              // Groups are only added at the end; one removed re-draws the rest.
              key={index}
              index={index + 1}
              only={draft.groups.length === 1}
              market={market}
              value={group}
              onChange={(next) => setGroup(index, next)}
              onRemove={() => change({ ...draft, groups: draft.groups.filter((_, at) => at !== index) })}
            />
          ))}
          {draft.groups.length < MAX_GROUPS && (
            <button
              type="button"
              onClick={() => change({ ...draft, groups: [...draft.groups, emptyGroup(market, draft.groups.at(-1))] })}
              className="inline-flex min-h-12 items-center self-start text-c14 font-inter-600 text-c1a5c48 underline underline-offset-4"
            >
              {manyUnitsContent.another}
            </button>
          )}
        </>
      ) : (
        <PastedPlotsFields market={market} value={draft} onChange={change} />
      )}
      {/* Beside the button: on a phone the top of a long form is out of sight. */}
      <FormError message={problem ?? error} />
      <div className="grid gap-2 sm:flex">
        <Button type="submit" isLoading={isLoading}>
          {setup ? setupContent.saveMany(manyUnitsContent.save(count, type)) : manyUnitsContent.save(count, type)}
        </Button>
        {onCancel && (
          <Button variant={ButtonVariant.Secondary} onClick={onCancel}>
            {unitsContent.cancel}
          </Button>
        )}
      </div>
    </form>
  );
}
