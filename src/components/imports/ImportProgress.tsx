import Spinner from "@/components/shared/Spinner";
import { progressText } from "@/resources/imports";
import { PublicImport } from "@/types/import";

// "Reading row 140 of 312" while Estapath works on the import. Announced
// politely; the page reads it again every couple of seconds.
export default function ImportProgress({ batch }: { batch: PublicImport }) {
  if (!batch.working) return null;
  const kind = batch.progress?.kind ?? batch.working.kind;
  const done = batch.progress?.done ?? 0;
  const total = batch.progress?.total ?? 0;
  const percent = total > 0 ? Math.round((done / total) * 100) : null;
  return (
    <div role="status" aria-live="polite" className="mb-4 flex flex-col gap-2 rounded-c12 border border-ce2e8f0 bg-cffffff p-4 shadow-card">
      <p className="flex items-center gap-2 text-c16 font-inter-600 text-c0f172a">
        <Spinner className="size-4" />
        {progressText(kind, done, total)}
      </p>
      {percent !== null && (
        <div className="h-2 w-full overflow-hidden rounded-full bg-cf1f5f9" aria-hidden>
          <div className="h-full bg-c1a5c48 transition-[width]" style={{ width: `${percent}%` }} />
        </div>
      )}
    </div>
  );
}
