import { cn } from "@/lib/utils";
import { buyersContent } from "@/resources/buyers";
import { BUYER_ROW_COLUMNS } from "@/constants/buyer";

// Column headings over BuyerRow from md up (the rows line up as a table);
// phones show the compact rows without them. Hidden from screen readers:
// each row reads as one link.
export default function BuyerListHeader({ showAssignee }: { showAssignee: boolean }) {
  const { columns } = buyersContent;
  return (
    <div
      aria-hidden
      className={cn(
        "hidden gap-4 border-b border-cf1f5f9 bg-cf8fafc px-4 py-2 text-c12 font-inter-600 tracking-wide text-c5b6b80 uppercase md:grid",
        showAssignee ? BUYER_ROW_COLUMNS.withAssignee : BUYER_ROW_COLUMNS.withoutAssignee
      )}
    >
      <span>{columns.name}</span>
      <span>{columns.stage}</span>
      <span>{columns.next}</span>
      {showAssignee && <span>{columns.assigned}</span>}
    </div>
  );
}
