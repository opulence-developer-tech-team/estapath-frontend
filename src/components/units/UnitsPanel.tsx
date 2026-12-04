"use client";

import { useCallback, useEffect, useState } from "react";
import { useSelector } from "react-redux";
import Button from "@/components/shared/Button";
import EmptyState from "@/components/shared/EmptyState";
import FormError from "@/components/shared/FormError";
import LoadingState from "@/components/shared/LoadingState";
import UnitForm from "@/components/units/UnitForm";
import UnitRow from "@/components/units/UnitRow";
import { useHttp } from "@/hooks/useHttp";
import { useMarket } from "@/hooks/useMarket";
import { ESTATE_API, unitApi } from "@/constants/estate";
import { UNIT_STATUS_LABELS, unitsContent } from "@/resources/units";
import { RootState } from "@/store/redux";
import { PublicUnit, UnitsPanelProps } from "@/types/unit";
import { cn } from "@/lib/utils";
import { EstateStatus, HttpMethod, Role, UnitStatus } from "@/utils/enum";

// The estate's plots and units with a status filter. Owner/Admins add, edit,
// reserve and remove them here while the estate is active.
export default function UnitsPanel({ estate, onChange }: UnitsPanelProps) {
  const isOwner = useSelector((state: RootState) => state.auth.user?.role) === Role.OwnerAdmin;
  const canChange = isOwner && estate.status === EstateStatus.Active;
  const { market } = useMarket();
  const { sendHttpRequest: loadUnits, error: loadError } = useHttp();
  const action = useHttp();
  const [units, setUnits] = useState<PublicUnit[] | null>(null);
  const [filter, setFilter] = useState<UnitStatus | "">("");
  // null: no form; "new": adding; otherwise the id being edited.
  const [editing, setEditing] = useState<string | null>(null);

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

  const setStatus = (unit: PublicUnit, status: UnitStatus) =>
    action.sendHttpRequest({ requestConfig: { url: `${unitApi(unit.id)}/status`, method: HttpMethod.Patch, body: { status } }, successRes: changed });

  const remove = (unit: PublicUnit) => {
    if (!window.confirm(unitsContent.confirmRemove(unit.label))) return;
    action.sendHttpRequest({ requestConfig: { url: unitApi(unit.id), method: HttpMethod.Delete }, successRes: changed });
  };

  const count = (status: UnitStatus | "") => (units ?? []).filter((unit) => !status || unit.status === status).length;
  const shown = (units ?? []).filter((unit) => !filter || unit.status === filter);
  const filters: (UnitStatus | "")[] = ["", ...Object.values(UnitStatus)];
  const locale = market?.locale;

  return (
    <section aria-labelledby="estate-units" className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-3">
        <h2 id="estate-units" className="text-c18 font-inter-700 text-c13201b">
          {unitsContent.title}
        </h2>
        {canChange && market && editing !== "new" && (
          <Button className="shrink-0" onClick={() => setEditing("new")}>
            {unitsContent.add}
          </Button>
        )}
      </div>
      {editing === "new" && market && <UnitForm estateId={estate.id} market={market} onSaved={changed} onCancel={() => setEditing(null)} />}
      <FormError message={loadError ?? action.error} />
      {!units && !loadError && <LoadingState message={unitsContent.loading} />}
      {units && units.length === 0 && editing !== "new" && <EmptyState message={canChange ? unitsContent.emptyOwner : unitsContent.empty} />}
      {units && units.length > 0 && (
        <>
          <div role="group" aria-label={unitsContent.filterLabel} className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1 [scrollbar-width:none]">
            {filters.map((status) => (
              <button
                key={status || "all"}
                type="button"
                aria-pressed={filter === status}
                onClick={() => setFilter(status)}
                className={cn(
                  "inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-c14 font-inter-600 transition-colors",
                  filter === status ? "border-c1a5c48 bg-c1a5c48 text-cffffff" : "border-cd5ddd9 bg-cffffff text-c33413b hover:border-c7b8882"
                )}
              >
                {status ? UNIT_STATUS_LABELS[status] : unitsContent.all}
                <span className="tabular-nums">{count(status)}</span>
              </button>
            ))}
          </div>
          {shown.length === 0 ? (
            <EmptyState message={unitsContent.emptyFiltered} />
          ) : (
            <ul aria-label={unitsContent.listLabel} className="grid gap-3 md:grid-cols-2">
              {shown.map((unit) =>
                editing === unit.id && market ? (
                  <li key={unit.id} className="md:col-span-2">
                    <UnitForm estateId={estate.id} market={market} unit={unit} onSaved={changed} onCancel={() => setEditing(null)} />
                  </li>
                ) : (
                  <UnitRow
                    key={unit.id}
                    unit={unit}
                    locale={locale ?? "en"}
                    canChange={canChange}
                    busy={action.isLoading}
                    onEdit={() => setEditing(unit.id)}
                    onStatus={(status) => setStatus(unit, status)}
                    onRemove={() => remove(unit)}
                  />
                )
              )}
            </ul>
          )}
        </>
      )}
    </section>
  );
}
