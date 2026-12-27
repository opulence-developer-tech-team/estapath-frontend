"use client";

import { useState } from "react";
import { useSelector } from "react-redux";
import Meanings from "@/components/metrics/Meanings";
import SideBySide, { Unknown, Written } from "@/components/metrics/SideBySide";
import Button from "@/components/shared/Button";
import { NO_REP, performancePage, REPS_AT_A_TIME } from "@/constants/metrics";
import { METRICS, metricsContent } from "@/resources/metrics";
import { RootState } from "@/store/redux";
import { RepFigures, RepsSectionProps, SideColumn, SideRow } from "@/types/metrics";
import { ButtonVariant, FigureUnit, MetricKey, PerformanceSection } from "@/utils/enum";
import { writeFigure } from "@/utils/metrics";

const WORK: [MetricKey, keyof RepFigures, FigureUnit?][] = [
  [MetricKey.Enquiries, "enquiries"],
  [MetricKey.Qualified, "qualified"],
  [MetricKey.InspectionsBooked, "booked"],
  [MetricKey.InspectionsCompleted, "completed"],
  [MetricKey.Purchases, "purchases"],
  [MetricKey.SalesValue, "valueMinor", FigureUnit.Money],
  [MetricKey.FirstContact, "firstContactMinutes", FigureUnit.Minutes],
];
const MONEY: typeof WORK = [
  [MetricKey.Collected, "collectedMinor", FigureUnit.Money],
  [MetricKey.Outstanding, "outstandingMinor", FigureUnit.Money],
  [MetricKey.Overdue, "overdueMinor", FigureUnit.Money],
];

// Everybody side by side, by name (16 §8): no order by result, no rank and no
// comparison with one another. A name opens that person's own figures.
export default function RepsSection({ data, filters }: RepsSectionProps) {
  const locale = useSelector((state: RootState) => state.auth.organization?.locale);
  const [shown, setShown] = useState(REPS_AT_A_TIME);
  const personPage = (person: string) => performancePage(PerformanceSection.Sales, { from: filters.from, to: filters.to, person });
  const people: SideRow<RepFigures>[] = [
    ...data.people.map((person) => ({ key: person.id, name: person.name, note: person.hasAccess ? undefined : metricsContent.noAccess, href: personPage(person.id), data: person })),
    ...(data.noRep ? [{ key: NO_REP, name: metricsContent.noRepRow, href: personPage(NO_REP), data: data.noRep }] : []),
  ];
  if (!people.length)
    return (
      <section className="rounded-c12 border border-dashed border-c7c8ba1 bg-cffffff p-6">
        <h2 className="text-c18 font-inter-700 text-c0f172a">{metricsContent.emptyTitle}</h2>
        <p className="mt-3 text-c16 text-c5b6b80">{metricsContent.emptyReps}</p>
      </section>
    );

  const columns = (list: typeof WORK) =>
    list.map(([metric, field, unit = FigureUnit.Count]): SideColumn<RepFigures> => ({
      label: METRICS[metric].label,
      short: METRICS[metric].short,
      cell: (figures) => (figures[field] === null ? <Unknown /> : <Written>{writeFigure(figures[field], unit, data.currency, locale)}</Written>),
    }));

  return (
    <div className="flex flex-col gap-4">
      <p className="text-c16 text-c0f172a">{metricsContent.repsDiffer}</p>
      <p className="text-c14 text-c5b6b80">{metricsContent.repsOpen}</p>
      <SideBySide
        label={metricsContent.sections[PerformanceSection.Reps]}
        first={metricsContent.personColumn}
        rows={[{ key: "everyone", name: metricsContent.everyoneRow, isTotal: true, data: data.everyone }, ...people.slice(0, shown)]}
        groups={[
          { caption: metricsContent.workCaption, columns: columns(WORK) },
          { caption: metricsContent.moneyCaption, note: metricsContent.moneyFollows, columns: columns(MONEY) },
        ]}
      />
      {people.length > shown && (
        <div className="flex flex-col items-center gap-2">
          <p className="text-c14 text-c5b6b80">{metricsContent.showing(shown, people.length)}</p>
          <Button variant={ButtonVariant.Secondary} onClick={() => setShown((count) => count + REPS_AT_A_TIME)}>
            {metricsContent.showMore}
          </Button>
        </div>
      )}
      <Meanings metrics={[...WORK, ...MONEY].map(([metric]) => metric)} />
    </div>
  );
}
