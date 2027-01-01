"use client";

import { useCallback, useDeferredValue, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useSelector } from "react-redux";
import Button from "@/components/shared/Button";
import EmptyState from "@/components/shared/EmptyState";
import FormError from "@/components/shared/FormError";
import Input from "@/components/shared/Input";
import LoadingState from "@/components/shared/LoadingState";
import ChangePricesForm from "@/components/units/ChangePricesForm";
import ManyUnitsForm from "@/components/units/ManyUnitsForm";
import UnitForm from "@/components/units/UnitForm";
import UnitRow, { unitColumns } from "@/components/units/UnitRow";
import { useHttp } from "@/hooks/useHttp";
import { useMarket } from "@/hooks/useMarket";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import { ADD_PLOTS_PARAM, ESTATE_API, unitApi } from "@/constants/estate";
import { UNIT_STATUS_LABELS, unitSearchKey, unitsContent } from "@/resources/units";
import { RootState } from "@/store/redux";
import { PublicUnit, UnitsPanelProps } from "@/types/unit";
import { cn } from "@/lib/utils";
import { ButtonVariant, EstateStatus, HttpMethod, Role, UnitPanelForm, UnitStatus } from "@/utils/enum";
import { useSnackbar } from "@/components/shell/SnackbarProvider";
import { changePricesContent, manyUnitsContent } from "@/resources/manyUnits";
import { canChangePrice } from "@/utils/unitPrices";
import { placeholders } from "@/resources/placeholders";

// The estate's plots and units, searchable by number and filtered by status.
// Owner/Admins add, edit, reserve and remove them here while the estate is
// active. Phones get compact rows that open their actions when tapped;
// desktops get a table (P2-FIX, estates with hundreds of plots).
export default function UnitsPanel({ estate, onChange }: UnitsPanelProps) {
  const isOwner = useSelector((state: RootState) => state.auth.user?.role) === Role.OwnerAdmin;
  const canChange = isOwner && estate.status === EstateStatus.Active;
  const { market } = useMarket();
  const { sendHttpRequest: loadUnits, error: loadError } = useHttp();
  const action = useHttp();
  const [units, setUnits] = useState<PublicUnit[] | null>(null);
  const [filter, setFilter] = useState<UnitStatus | "">("");
  const [search, setSearch] = useState("");
  // Typing stays quick with hundreds of rows: the list follows a moment later.
  const deferredSearch = useDeferredValue(search);
  // null: no form; one of the three at the top; otherwise the id being edited.
  const [editing, setEditing] = useState<UnitPanelForm | string | null>(null);
  const snackbar = useSnackbar();
  // "Add plots" elsewhere leads here with the form open, each time it is tapped.
  const asked = useSearchParams().get(ADD_PLOTS_PARAM);
  const [answered, setAnswered] = useState<string | null>(null);
  if (asked !== answered) {
    setAnswered(asked);
    if (asked && canChange) setEditing(UnitPanelForm.Many);
  }
  // Phone: the one row whose actions are open.
  const [openId, setOpenId] = useState<string | null>(null);
  // The table needs a wide screen: below 1280 px (tablets and small laptops,
  // beside the navigation rail) its prices would be cut short.
  const isDesktop = useMediaQuery("(min-width: 1280px)");

  const refresh = useCallback(
    () =>
      loadUnits({
        requestConfig: { url: ESTATE_API.UNITS, method: HttpMethod.Get, params: { estateId: estate.id } },
        successRes: (res) => setUnits(res.data.data.units as PublicUnit[]),
      }),
    [loadUnits, estate.id]
  );

  useEffect(() => {
    refresh();
  }, [refresh]);

  const changed = () => {
    setEditing(null);
    refresh();
    onChange();
  };

  const changedMany = (message: string) => {
    changed();
    snackbar.show({ message });
  };

  const setStatus = (unit: PublicUnit, status: UnitStatus) =>
    action.sendHttpRequest({ requestConfig: { url: `${unitApi(unit.id)}/status`, method: HttpMethod.Patch, body: { status } }, successRes: changed });

  const remove = (unit: PublicUnit) => {
    if (!window.confirm(unitsContent.confirmRemove(unit.label))) return;
    action.sendHttpRequest({ requestConfig: { url: unitApi(unit.id), method: HttpMethod.Delete }, successRes: changed });
  };

  // The search narrows everything, and the counts show what it found.
  const matching = useMemo(() => {
    const key = unitSearchKey(deferredSearch);
    return key ? (units ?? []).filter((unit) => unitSearchKey(unit.label).includes(key)) : (units ?? []);
  }, [units, deferredSearch]);
  const count = (status: UnitStatus | "") => matching.filter((unit) => !status || unit.status === status).length;
  const shown = matching.filter((unit) => !filter || unit.status === filter);
  const filters: (UnitStatus | "")[] = ["", ...Object.values(UnitStatus)];
  const locale = market?.locale;
  const topForm = Object.values<string>(UnitPanelForm).includes(editing ?? "");

  return (
    <section aria-labelledby="estate-units" className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="estate-units" className="text-c18 font-inter-700 text-c0f172a">
          {unitsContent.title}
        </h2>
        {canChange && market && units && !topForm && (
          <div className="flex flex-wrap gap-2">
            {units.some(canChangePrice) && (
              <Button variant={ButtonVariant.Secondary} onClick={() => setEditing(UnitPanelForm.Prices)}>
                {changePricesContent.open}
              </Button>
            )}
            <Button variant={units.length ? ButtonVariant.Secondary : ButtonVariant.Primary} onClick={() => setEditing(UnitPanelForm.Many)}>
              {manyUnitsContent.open}
            </Button>
            <Button variant={units.length ? ButtonVariant.Primary : ButtonVariant.Secondary} onClick={() => setEditing(UnitPanelForm.One)}>
              {unitsContent.add}
            </Button>
          </div>
        )}
      </div>
      {editing === UnitPanelForm.Many && market && <ManyUnitsForm estateId={estate.id} market={market} onSaved={(added) => changedMany(manyUnitsContent.saved(added))} onCancel={() => setEditing(null)} />}
      {editing === UnitPanelForm.Prices && market && units && (
        <ChangePricesForm estateId={estate.id} market={market} units={units} onSaved={(count) => changedMany(changePricesContent.saved(count))} onStale={refresh} onCancel={() => setEditing(null)} />
      )}
      {editing === UnitPanelForm.One && market && <UnitForm estateId={estate.id} market={market} onSaved={changed} onCancel={() => setEditing(null)} />}
      <FormError message={loadError ?? action.error} />
      {!units && !loadError && <LoadingState message={unitsContent.loading} />}
      {units && units.length === 0 && !topForm && <EmptyState message={canChange ? unitsContent.emptyOwner : unitsContent.empty} />}
      {units && units.length > 0 && (
        <>
          <Input
            label={unitsContent.search}
            type="search"
            inputMode="search"
            autoComplete="off"
            placeholder={placeholders.unitSearch}
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
          <div role="group" aria-label={unitsContent.filterLabel} className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1 [scrollbar-width:none]">
            {filters.map((status) => (
              <button
                key={status || "all"}
                type="button"
                aria-pressed={filter === status}
                onClick={() => setFilter(status)}
                className={cn(
                  "inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-c14 font-inter-600 transition-colors",
                  filter === status ? "border-c1a5c48 bg-c1a5c48 text-cffffff" : "border-ce2e8f0 bg-cffffff text-c334155 hover:border-c7c8ba1"
                )}
              >
                {status ? UNIT_STATUS_LABELS[status] : unitsContent.all}
                <span className="tabular-nums">{count(status)}</span>
              </button>
            ))}
          </div>
          {shown.length === 0 ? (
            <EmptyState message={deferredSearch.trim() ? unitsContent.emptySearch(deferredSearch.trim()) : unitsContent.emptyFiltered} />
          ) : (
            <div className="overflow-hidden rounded-c12 border border-ce2e8f0 bg-cffffff shadow-card">
              {isDesktop && (
                <div aria-hidden className={cn(unitColumns(canChange), "border-b border-cf1f5f9 bg-cf8fafc px-4 py-2.5 text-c12 font-inter-600 uppercase text-c5b6b80")}>
                  <span>{unitsContent.columns.unit}</span>
                  <span>{unitsContent.columns.size}</span>
                  <span className="text-right">{unitsContent.columns.price}</span>
                  <span>{unitsContent.columns.status}</span>
                  {canChange && <span>{unitsContent.columns.actions}</span>}
                </div>
              )}
              <ul aria-label={unitsContent.listLabel} className="divide-y divide-cf1f5f9">
                {shown.map((unit) =>
                  editing === unit.id && market ? (
                    <li key={unit.id} className="p-3">
                      <UnitForm estateId={estate.id} market={market} unit={unit} onSaved={changed} onCancel={() => setEditing(null)} />
                    </li>
                  ) : (
                    <UnitRow
                      key={unit.id}
                      unit={unit}
                      locale={locale ?? "en"}
                      canChange={canChange}
                      busy={action.isLoading}
                      isDesktop={isDesktop}
                      open={openId === unit.id}
                      onToggle={() => setOpenId((current) => (current === unit.id ? null : unit.id))}
                      onEdit={() => setEditing(unit.id)}
                      onStatus={(status) => setStatus(unit, status)}
                      onRemove={() => remove(unit)}
                    />
                  )
                )}
              </ul>
            </div>
          )}
        </>
      )}
    </section>
  );
}
