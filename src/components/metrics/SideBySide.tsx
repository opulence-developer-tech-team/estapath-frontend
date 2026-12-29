import Link from "@/components/shared/PageLink";
import { CARD } from "@/components/metrics/MetricCard";
import { metricsContent } from "@/resources/metrics";
import { SideBySideProps, SideRow } from "@/types/metrics";

const NOTE = "text-c14 text-c5b6b80";

// The same figures for several people, sources or campaigns: a card each on a
// phone, tables on a desktop, so nothing scrolls sideways (16 §11.4). The
// first row is everything together.
export default function SideBySide<T>({ label, first, rows, groups }: SideBySideProps<T>) {
  const name = (row: SideRow<T>) => (
    <>
      {row.href ? (
        <Link href={row.href} className="inline-flex min-h-12 items-center font-inter-600 break-words text-c1a5c48 underline decoration-c7c8ba1 underline-offset-4">
          {row.name}
        </Link>
      ) : (
        <span className="inline-flex min-h-12 items-center font-inter-700 text-c0f172a">{row.name}</span>
      )}
      {row.note && <span className={`block font-normal ${NOTE}`}>{row.note}</span>}
    </>
  );
  return (
    <>
      <div className="hidden flex-col gap-4 xl:flex">
        {groups.map((group) => (
          <div key={group.caption} className="flex flex-col gap-4">
            {group.note && <p className={NOTE}>{group.note}</p>}
            <div className="overflow-hidden rounded-c12 border border-ce2e8f0 bg-cffffff shadow-card">
              <table className="w-full text-left text-c14">
                <caption className="sr-only">{group.caption}</caption>
                <thead className="bg-cf8fafc align-bottom text-c334155">
                  <tr>
                    <th scope="col" className="py-3 pr-2 pl-3 font-inter-600">
                      {first}
                    </th>
                    {group.columns.map((column) => (
                      <th key={column.label} scope="col" className="px-2 py-3 text-right font-inter-600 last:pr-3">
                        {column.short ?? column.label}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row) => (
                    <tr key={row.key} className="border-t border-cf1f5f9">
                      <th scope="row" className="py-2 pr-2 pl-3 text-c16">
                        {name(row)}
                      </th>
                      {group.columns.map((column) => (
                        <td key={column.label} className={`px-2 py-3 text-right tabular-nums last:pr-3 text-c0f172a ${row.isTotal ? "font-inter-700" : ""}`}>
                          {column.cell(row.data)}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ))}
      </div>

      <ul aria-label={label} className="grid gap-3 md:grid-cols-2 md:gap-4 xl:hidden">
        {rows.map((row, index) => (
          <li key={row.key} className={`${CARD} flex min-w-0 flex-col gap-1`}>
            <h3 className="text-c16">{name(row)}</h3>
            {groups.map((group, at) => (
              <div key={group.caption} className={at ? "mt-1 border-t border-ce2e8f0 pt-2" : ""}>
                {group.note && index === 0 && <p className={`mb-1 ${NOTE}`}>{group.note}</p>}
                <dl className="flex flex-col gap-1">
                  {group.columns.map((column) => (
                    <div key={column.label} className="flex items-baseline justify-between gap-3">
                      <dt className={NOTE}>{column.label}</dt>
                      <dd className="text-right text-c16 font-inter-600 tabular-nums text-c0f172a">{column.cell(row.data)}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            ))}
          </li>
        ))}
      </ul>
    </>
  );
}

// Written the same way everywhere; an amount never breaks in the middle.
export const Written = ({ children }: { children: React.ReactNode }) => <span className="whitespace-nowrap">{children}</span>;
// Something that isn't a number: quieter, and it may wrap.
export const Unknown = ({ children = metricsContent.notMeasured }: { children?: React.ReactNode }) => <span className="font-inter-500 text-c5b6b80">{children}</span>;
