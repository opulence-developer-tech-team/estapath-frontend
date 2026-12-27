import Definition from "@/components/metrics/Definition";
import { METRICS, metricsContent } from "@/resources/metrics";
import { MeaningsProps } from "@/types/metrics";

// Every figure of a table has its meaning one tap away (16 §11.4).
export default function Meanings({ metrics }: MeaningsProps) {
  return (
    <section aria-label={metricsContent.meanings} className="flex flex-col">
      <h2 className="text-c16 font-inter-700 text-c0f172a">{metricsContent.meanings}</h2>
      <ul className="grid grid-cols-2 gap-x-4 md:grid-cols-3">
        {metrics.map((metric) => (
          <li key={metric} className="flex min-h-12 items-center justify-between gap-1 text-c14 text-c334155">
            {METRICS[metric].label}
            <span className="my-3 mr-3">
              <Definition metric={metric} />
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
