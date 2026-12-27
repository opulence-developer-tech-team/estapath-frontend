"use client";

import SideBySide, { Written } from "@/components/metrics/SideBySide";
import { performancePage } from "@/constants/metrics";
import { AI_ANSWERS, AI_KINDS, AI_KIND_NOTES, metricsContent } from "@/resources/metrics";
import { AiAnswers, AiSectionProps, SideColumn } from "@/types/metrics";
import { PerformanceSection } from "@/utils/enum";

const DECIDED = ["used", "changed", "turnedDown"] as const;
const ALL = [...DECIDED, "notAnswered", "waiting"] as const;
const HEADING = "text-c18 font-inter-700 text-c0f172a";
const NOTE = "text-c14 text-c5b6b80";

const columnsOf = <K extends keyof AiAnswers>(keys: readonly K[]) =>
  keys.map((key): SideColumn<Pick<AiAnswers, K>> => ({ label: AI_ANSWERS[key].label, cell: (answers) => <Written>{answers[key].toLocaleString("en")}</Written> }));

// What people did with the AI's suggestions (16 §10). No single score: used
// means someone agreed, not that it was right.
export default function AiSection({ data, filters }: AiSectionProps) {
  const { kinds, people, everything, noOne } = data;
  if (!kinds.length)
    return (
      <section className="rounded-c12 border border-dashed border-c7c8ba1 bg-cffffff p-6">
        <h2 className="text-c18 font-inter-700 text-c0f172a">{metricsContent.emptyTitle}</h2>
        <p className="mt-3 text-c16 text-c5b6b80">{metricsContent.aiEmpty}</p>
      </section>
    );
  return (
    <div className="flex flex-col gap-8">
      <section aria-labelledby="ai-kinds" className="flex flex-col gap-4">
        <div>
          <h2 id="ai-kinds" className={HEADING}>
            {metricsContent.aiByKind}
          </h2>
          <p className={NOTE}>{metricsContent.aiByKindNote}</p>
        </div>
        <SideBySide
          label={metricsContent.aiByKind}
          first={metricsContent.aiKindColumn}
          rows={[{ key: "everything", name: metricsContent.everythingRow, isTotal: true, data: everything }, ...kinds.map((row) => ({ key: row.kind, name: AI_KINDS[row.kind], note: AI_KIND_NOTES[row.kind], data: row }))]}
          groups={[{ caption: metricsContent.aiByKind, columns: columnsOf(ALL) }]}
        />
      </section>

      <section aria-labelledby="ai-people" className="flex flex-col gap-4">
        <div>
          <h2 id="ai-people" className={HEADING}>
            {metricsContent.aiByPerson}
          </h2>
          <p className={NOTE}>{metricsContent.aiByPersonNote}</p>
        </div>
        {people.length > 0 && (
          <SideBySide
            label={metricsContent.aiByPerson}
            first={metricsContent.personColumn}
            rows={people.map((person) => ({
              key: person.id || "unknown",
              name: person.name,
              note: person.id && !person.hasAccess ? metricsContent.noAccess : undefined,
              href: person.id ? performancePage(PerformanceSection.Sales, { from: filters.from, to: filters.to, person: person.id }) : undefined,
              data: person,
            }))}
            groups={[{ caption: metricsContent.aiByPerson, columns: columnsOf(DECIDED) }]}
          />
        )}
        {noOne.notAnswered + noOne.waiting > 0 && <p className="text-c16 text-c0f172a">{metricsContent.aiNoOne(noOne.notAnswered, noOne.waiting)}</p>}
      </section>

      <section aria-labelledby="ai-meanings" className="flex flex-col gap-3">
        <h2 id="ai-meanings" className={HEADING}>
          {metricsContent.meanings}
        </h2>
        <dl className="flex max-w-3xl flex-col gap-3">
          {ALL.map((key) => (
            <div key={key}>
              <dt className="text-c16 font-inter-600 text-c0f172a">{AI_ANSWERS[key].label}</dt>
              <dd className="text-c14 text-c334155">{AI_ANSWERS[key].meaning}</dd>
            </div>
          ))}
        </dl>
      </section>
    </div>
  );
}
