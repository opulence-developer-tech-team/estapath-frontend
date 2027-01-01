"use client";

import { SubmitEvent, useMemo, useState } from "react";
import Button from "@/components/shared/Button";
import ChoiceButtons from "@/components/shared/ChoiceButtons";
import FormError from "@/components/shared/FormError";
import Input from "@/components/shared/Input";
import Select from "@/components/shared/Select";
import { useHttp } from "@/hooks/useHttp";
import { unitPricesApi } from "@/constants/estate";
import { placeholders } from "@/resources/placeholders";
import { changePricesContent, manyUnitsContent } from "@/resources/manyUnits";
import { unitSearchKey, unitsContent } from "@/resources/units";
import { ChangePricesFormProps, PublicUnit } from "@/types/unit";
import { ButtonVariant, HttpMethod, PriceTarget } from "@/utils/enum";
import { formatMoney, toMinorUnits } from "@/utils/money";
import { MANY_UNITS_MAX } from "@/utils/plotNumbers";
import { byPrice, canChangePrice } from "@/utils/unitPrices";

// One new price for many plots (doc 19 §A4, correction 7). Each plot is sent
// with the version on this screen: if somebody else sold or changed one,
// nothing is saved, and the list is read again.
export default function ChangePricesForm({ estateId, market, units, onSaved, onStale, onCancel }: ChangePricesFormProps) {
  const { sendHttpRequest, isLoading, error, setError } = useHttp();
  const changeable = useMemo(() => units.filter(canChangePrice), [units]);
  const groups = useMemo(() => byPrice(changeable), [changeable]);
  const [target, setTarget] = useState(PriceTarget.All);
  const [groupPrice, setGroupPrice] = useState<string>("");
  const [chosen, setChosen] = useState<ReadonlySet<string>>(new Set());
  const [search, setSearch] = useState("");
  const [price, setPrice] = useState("");
  const [problem, setProblem] = useState<string | null>(null);

  const money = (minor: number) => formatMoney(minor, market.currency, market.locale);
  const group = groups.find((one) => String(one.priceMinor) === groupPrice) ?? groups[0];
  const picked: PublicUnit[] = target === PriceTarget.All ? changeable : target === PriceTarget.Group ? (group?.units ?? []) : changeable.filter((unit) => chosen.has(unit.id));
  const priceMinor = toMinorUnits(price, market.currency);
  const moving = picked.filter((unit) => unit.priceMinor !== priceMinor);

  const edited = () => {
    setProblem(null);
    setError(null);
  };
  const toggle = (id: string) => {
    edited();
    setChosen((current) => {
      const next = new Set(current);
      if (!next.delete(id)) next.add(id);
      return next;
    });
  };

  const handleSubmit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    const wrong = !picked.length ? changePricesContent.none : !priceMinor ? changePricesContent.badPrice : !moving.length ? changePricesContent.same : moving.length > MANY_UNITS_MAX ? manyUnitsContent.tooMany(moving.length) : null;
    setProblem(wrong);
    if (wrong) return;
    sendHttpRequest({
      requestConfig: { url: unitPricesApi, method: HttpMethod.Patch, body: { estateId, priceMinor, units: moving.map(({ id, updatedAt }) => ({ id, updatedAt })) } },
      successRes: () => onSaved(moving.length),
      errorRes: (res) => {
        if (res.status === 409) onStale();
      },
      onTimeout: onStale,
    });
  };

  const key = unitSearchKey(search);
  const listed = key ? changeable.filter((unit) => unitSearchKey(unit.label).includes(key)) : changeable;

  return (
    <form onSubmit={handleSubmit} aria-label={changePricesContent.title} className="flex flex-col gap-5 rounded-c12 border border-c1a5c48 bg-cffffff p-4 shadow-card sm:p-6" noValidate>
      <div>
        <h3 className="text-c18 font-inter-700 text-c0f172a">{changePricesContent.title}</h3>
        <p className="mt-1 text-c14 text-c5b6b80">{changePricesContent.intro}</p>
      </div>
      <ChoiceButtons
        label={changePricesContent.which}
        name="price-target"
        value={target}
        options={[
          { value: PriceTarget.All, label: changePricesContent.all(changeable.length) },
          { value: PriceTarget.Group, label: changePricesContent.group },
          { value: PriceTarget.ByHand, label: changePricesContent.byHand },
        ]}
        onChange={(next) => {
          edited();
          setTarget(next);
        }}
      />
      {target === PriceTarget.Group && group && (
        <Select
          label={changePricesContent.groupField}
          value={String(group.priceMinor)}
          onChange={(event) => {
            edited();
            setGroupPrice(event.target.value);
          }}
          options={groups.map((one) => ({ value: String(one.priceMinor), label: changePricesContent.groupOption(one.units.length, money(one.priceMinor)) }))}
        />
      )}
      {target === PriceTarget.ByHand && (
        <div className="flex flex-col gap-3">
          <Input label={changePricesContent.find} type="search" placeholder={placeholders.unitSearch} autoComplete="off" value={search} onChange={(event) => setSearch(event.target.value)} />
          <fieldset className="min-w-0">
            <legend className="mb-2 flex w-full text-c14 font-inter-500 text-c0f172a">
              {changePricesContent.list} · {changePricesContent.chosen(chosen.size)}
            </legend>
            <div className="max-h-80 divide-y divide-cf1f5f9 overflow-y-auto rounded-c12 border border-ce2e8f0">
              {listed.map((unit) => (
                <label key={unit.id} className="flex min-h-12 cursor-pointer items-center gap-3 px-4 text-c16">
                  <input type="checkbox" checked={chosen.has(unit.id)} onChange={() => toggle(unit.id)} className="size-5 shrink-0 accent-c1a5c48" />
                  <span className="min-w-0 flex-1 truncate font-inter-600 text-c0f172a">{unit.label}</span>
                  <span className="shrink-0 text-c14 tabular-nums text-c334155">{money(unit.priceMinor)}</span>
                </label>
              ))}
              {!listed.length && <p className="px-4 py-3 text-c14 text-c5b6b80">{unitsContent.emptySearch(search.trim())}</p>}
            </div>
          </fieldset>
        </div>
      )}
      <Input
        label={changePricesContent.price(market.currency)}
        placeholder={placeholders.newPrice}
        inputMode="decimal"
        autoComplete="off"
        className="tabular-nums"
        value={price}
        onChange={(event) => {
          edited();
          setPrice(event.target.value);
        }}
        required
      />
      <div role="status" className="empty:hidden">
        {priceMinor && picked.length > 0 ? (
          <ul className="flex flex-col gap-1 rounded-c12 bg-ce6f0ec px-4 py-3 text-c14 font-inter-600 tabular-nums text-c0f172a">
            {byPrice(picked).map((one) => (
              <li key={one.priceMinor}>{one.priceMinor === priceMinor ? changePricesContent.already(one.units.length, money(priceMinor)) : changePricesContent.becomes(one.units.length, money(one.priceMinor), money(priceMinor))}</li>
            ))}
          </ul>
        ) : null}
      </div>
      <FormError message={problem ?? error} />
      <div className="grid gap-2 sm:flex">
        <Button type="submit" isLoading={isLoading}>
          {changePricesContent.save(priceMinor ? moving.length : 0)}
        </Button>
        <Button variant={ButtonVariant.Secondary} onClick={onCancel}>
          {unitsContent.cancel}
        </Button>
      </div>
    </form>
  );
}
