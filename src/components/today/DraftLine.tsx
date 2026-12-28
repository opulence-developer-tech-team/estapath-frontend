import Icon from "@/components/shared/Icon";
import { messageContent } from "@/resources/messages";
import { DraftLineProps } from "@/types/today";
import { DraftState, IconName } from "@/utils/enum";

const link = "inline-flex min-h-12 items-center text-c14 font-inter-600 underline underline-offset-4";

// Whose words are in the box (15 §12): violet and the icon only for the
// AI's. One line of the same height in every state, so the buttons under it
// don't move as the AI answers.
export default function DraftLine({ ai, edited, hasOwn, onShow, onLeave }: DraftLineProps) {
  return (
    <div className="flex min-h-12 flex-wrap items-center justify-between gap-x-4 text-c14">
      <p role="status" className={ai.state === DraftState.Offered ? "sr-only" : ai.state === DraftState.Used ? "flex items-center gap-1.5 text-c5b21b6" : "text-c5b6b80"}>
        {ai.state === DraftState.Used && <Icon name={IconName.Sparkle} className="size-4 shrink-0" />}
        {ai.state === DraftState.Used && <span className="sr-only">{messageContent.aiSwapped} </span>}
        {ai.state === DraftState.Used && messageContent.aiWords}
        {ai.state === DraftState.Asking && messageContent.aiWriting}
        {ai.state === DraftState.None && messageContent.aiNone}
      </p>
      {ai.state === DraftState.Offered && (
        <button type="button" className={`${link} mr-auto gap-1.5 text-c5b21b6`} onClick={onShow}>
          <Icon name={IconName.Sparkle} className="size-4 shrink-0" />
          {messageContent.aiOffered}
        </button>
      )}
      {ai.state === DraftState.Used && !edited && (
        <button type="button" className={`${link} text-c1a5c48`} onClick={onLeave}>
          {hasOwn ? messageContent.useMine : messageContent.usePlain}
        </button>
      )}
    </div>
  );
}
