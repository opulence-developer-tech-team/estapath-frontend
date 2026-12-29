import Button from "@/components/shared/Button";
import ButtonLink from "@/components/shared/ButtonLink";
import Icon from "@/components/shared/Icon";
import StatusBadge from "@/components/shared/StatusBadge";
import { buyerPage } from "@/constants/buyer";
import { groupDaysContent, MARK_LABELS, VISIT_STATUS } from "@/resources/groupDays";
import { DayBuyerRowProps } from "@/types/groupDay";
import { BadgeTone, ButtonVariant, IconName, InspectionStatus } from "@/utils/enum";
import { DayMark, InspectionDayStatus } from "@/utils/paperEnum";
import { dayState } from "@/utils/groupDay";

const MARKS = [
  { mark: DayMark.Came, icon: IconName.Check, classes: "border-c047857 text-c047857" },
  { mark: DayMark.DidNotCome, icon: IconName.Cross, classes: "text-cb42318" },
];

// One person on a group day (17 §B4): the name, how many are with them, and
// on the day itself Came or Didn't come, in words and with an icon.
export default function DayBuyerRow({ day, row, waiting, showRep, isUndoing, onMark, onUndo, onEdit, onOutcome }: DayBuyerRowProps) {
  const { buyer, status, isOnDay } = row;
  const isComing = status === InspectionStatus.Scheduled;
  const isLeft = isComing && (day.stillToClose || day.status === InspectionDayStatus.Closed);
  const state = waiting
    ? { label: groupDaysContent.waiting(MARK_LABELS[waiting.mark]), tone: BadgeTone.Pending }
    : !isOnDay && status === InspectionStatus.Cancelled
      ? { label: groupDaysContent.offList, tone: BadgeTone.Neutral }
      : isLeft
        ? { label: groupDaysContent.notMarked, tone: day.status === InspectionDayStatus.Closed || dayState(day).isOverdue ? BadgeTone.Overdue : BadgeTone.Pending }
        : VISIT_STATUS[status];
  const isMarking = day.isMarking && isOnDay;
  const canUndo = isMarking && (waiting || (!isComing && !row.isWrittenDown));

  return (
    <li className="flex flex-col gap-3 px-4 py-3">
      <span className="flex items-center gap-3">
        <span className="flex min-w-0 flex-1 flex-col gap-1">
          <span className="text-c16 font-inter-700 wrap-break-word text-c0f172a">
            {buyer.name} {row.guests > 0 && <span className="text-c14 font-inter-500 text-c5b6b80">{groupDaysContent.withThem(row.guests)}</span>}
          </span>
          <span className="flex flex-wrap items-center gap-x-3 gap-y-1 text-c14 text-c5b6b80">
            <StatusBadge label={state.label} tone={state.tone} />
            {row.arrivedUnbooked && isOnDay && <span>{groupDaysContent.arrived}</span>}
            {buyer.phoneEnd && <span className="tabular-nums">{groupDaysContent.phoneEnd(buyer.phoneEnd)}</span>}
            {buyer.optedOut && <span className="text-cb42318">{groupDaysContent.optedOut}</span>}
            {showRep && row.assignedTo && <span>{groupDaysContent.withRep(row.assignedTo)}</span>}
          </span>
        </span>
        {day.status === InspectionDayStatus.Open && isOnDay && row.isOwn && !waiting && !buyer.isRemoved && (
          <Button variant={ButtonVariant.Secondary} className="shrink-0 px-4" aria-label={groupDaysContent.edit(buyer.name)} onClick={onEdit}>
            {groupDaysContent.editShort}
          </Button>
        )}
        {!isOnDay && row.isOwn && !buyer.isRemoved && (
          <ButtonLink variant={ButtonVariant.Secondary} className="shrink-0 px-4" href={buyerPage(buyer.id)}>
            {groupDaysContent.sendMessage}
            <span className="sr-only"> {groupDaysContent.toName(buyer.name)}</span>
          </ButtonLink>
        )}
      </span>
      {isMarking && isComing && !waiting && (
        <span className="grid grid-cols-2 gap-2 sm:max-w-md">
          {MARKS.map(({ mark, icon, classes }) => (
            <Button key={mark} variant={ButtonVariant.Secondary} className={`px-2 ${classes}`} aria-label={groupDaysContent.mark(MARK_LABELS[mark], buyer.name)} onClick={() => onMark(mark)}>
              <Icon name={icon} className="size-5 shrink-0" />
              {MARK_LABELS[mark]}
            </Button>
          ))}
        </span>
      )}
      {(canUndo || (row.needsOutcome && !waiting)) && (
        <span className="flex flex-wrap gap-2">
          {row.needsOutcome && !waiting && (
            <Button variant={ButtonVariant.Secondary} aria-label={groupDaysContent.outcomeFor(buyer.name)} onClick={onOutcome}>
              {groupDaysContent.outcome}
            </Button>
          )}
          {canUndo && (
            <Button variant={ButtonVariant.Secondary} isLoading={isUndoing} aria-label={groupDaysContent.undoFor(buyer.name)} onClick={onUndo}>
              {groupDaysContent.undo}
            </Button>
          )}
        </span>
      )}
    </li>
  );
}
