import { groupDaysContent } from "@/resources/groupDays";
import { GroupDayFigures } from "@/types/groupDay";

const ORDER = ["bookedBefore", "arrivedUnbooked", "came", "didNotCome", "notMarked", "cancelled", "peopleWhoCame"] as const;

// The day in numbers (17 §B7): the Owner's whole day, or a rep's own buyers.
// Reps are never listed side by side.
export default function DayFigures({ figures, isOwner }: { figures: GroupDayFigures; isOwner: boolean }) {
  const title = isOwner ? groupDaysContent.figures : groupDaysContent.yourFigures;
  return (
    <section aria-label={title} className="flex flex-col gap-3 rounded-c12 border border-ce2e8f0 bg-cffffff p-4 shadow-card sm:p-6">
      <h2 className="text-c18 font-inter-700 text-c0f172a">{title}</h2>
      <dl className="grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-4">
        {ORDER.map((key) => (
          <div key={key} className="flex flex-col-reverse justify-end">
            <dt className="text-c14 text-c5b6b80">{groupDaysContent.figureLabels[key]}</dt>
            <dd className="text-c24 font-inter-700 tabular-nums text-c0f172a">{figures[key]}</dd>
          </div>
        ))}
      </dl>
      {figures.withoutOutcome > 0 && <p className="text-c16 text-c334155">{groupDaysContent.withoutOutcome(figures.withoutOutcome)}</p>}
      {figures.came > 0 && <p className="text-c16 text-c334155">{groupDaysContent.bought(figures.came, figures.boughtSince)}</p>}
    </section>
  );
}
