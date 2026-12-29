"use client";

import { useState } from "react";
import { useSelector } from "react-redux";
import Link from "@/components/shared/PageLink";
import Button from "@/components/shared/Button";
import ButtonLink from "@/components/shared/ButtonLink";
import FormError from "@/components/shared/FormError";
import Icon from "@/components/shared/Icon";
import Sheet from "@/components/shared/Sheet";
import Spinner from "@/components/shared/Spinner";
import CallSheet from "@/components/today/CallSheet";
import LaterSheet from "@/components/today/LaterSheet";
import MessagePanel from "@/components/today/MessagePanel";
import OutcomeSheet from "@/components/today/OutcomeSheet";
import RepSheet from "@/components/today/LazyRepSheet";
import { useSnackbar } from "@/components/shell/SnackbarProvider";
import { useHttp } from "@/hooks/useHttp";
import { useDraftAhead } from "@/hooks/useMessageDraft";
import { useOpenRow } from "@/hooks/useOpenRow";
import { useIsOwner, usePermission } from "@/hooks/usePermission";
import { buyerApi, buyerEditPage, buyerPage } from "@/constants/buyer";
import { salePage } from "@/constants/sale";
import { STAGE_LABELS } from "@/resources/buyers";
import { BRIEF_LABELS, todayContent } from "@/resources/today";
import { messageContent } from "@/resources/messages";
import { messageCardContent, messageOpening } from "@/resources/messagesCard";
import { RootState } from "@/store/redux";
import { OpenRowProps } from "@/types/today";
import { formatInZone } from "@/utils/format";
import { BriefLine, ButtonVariant, DailyAction, DailyReason, DailySection, HttpMethod, IconName, MessagePurpose, Permission, RowSheet } from "@/utils/enum";

const INSPECTION_REASONS = [DailyReason.InspectionToday, DailyReason.InspectionTomorrow, DailyReason.InspectionOutcome];

// A row, open in its place (15 §12): read again from the server, so what it
// offers is true now; the brief; the one main action, then the others.
export default function OpenRow({ row: listed, team, ahead, onCleared, onRefresh, onAsk }: OpenRowProps) {
  const isOwner = useIsOwner();
  const mayVerify = usePermission(Permission.VerifyPayments);
  const snackbar = useSnackbar();
  const saver = useHttp();
  const organization = useSelector((state: RootState) => state.auth.organization);
  const buyerId = listed.buyer.id;
  const reader = useOpenRow(buyerId);
  const { data, load } = reader;
  useDraftAhead(ahead, data !== null);
  const [sheet, setSheet] = useState<RowSheet | null>(null);
  // Tapped "Send a message" on a row whose main action is something else.
  const [writing, setWriting] = useState(false);
  // The visit was just recorded: the message about it, at once (3.3).
  const [visited, setVisited] = useState<{ said: string; at: number } | null>(null);

  if (!data) {
    return (
      <div className="px-4 pb-4">
        {reader.error ? (
          <FormError message={reader.error} />
        ) : (
          <p role="status" className="flex min-h-12 items-center gap-3 text-c14 text-c5b6b80">
            <Spinner />
            {messageOpening.opening}
          </p>
        )}
      </div>
    );
  }

  const { row, contact, message } = data;
  const panel = message && <MessagePanel buyer={{ id: buyerId, name: listed.buyer.name }} message={message} state={reader} onAsk={onAsk} />;
  if (visited !== null) {
    // What was read before the visit was recorded holds the old words, which
    // no longer fit: nothing to send until the new ones are here.
    const fresh = reader.checkedAt >= visited.at;
    return (
      <div className="flex flex-col gap-4 px-4 pb-4">
        <p className="text-c16 font-inter-600 text-c0f172a">{messageContent.afterVisit(listed.buyer.name)}</p>
        {fresh && panel}
        {!fresh && !reader.error && (
          <p role="status" className="flex min-h-12 items-center gap-3 text-c14 text-c5b6b80">
            <Spinner />
            {messageOpening.opening}
          </p>
        )}
        {!fresh && reader.error && (
          <>
            <FormError message={reader.error} hasOwnRetry />
            <Button isLoading={reader.isLoading} className="w-full sm:w-auto sm:self-start" onClick={() => load()}>
              {messageContent.checkAgain}
            </Button>
          </>
        )}
        <Button variant={ButtonVariant.Secondary} className="w-full sm:w-auto sm:self-start" onClick={() => onCleared(visited.said)}>
          {messageContent.skip}
        </Button>
      </div>
    );
  }
  const pageLink = (
    <Link href={buyerPage(buyerId)} className="inline-flex min-h-12 items-center text-c14 font-inter-600 text-c1a5c48 underline underline-offset-4">
      {todayContent.buyerPage}
    </Link>
  );
  // Someone dealt with it since the list was read (15 §4.5).
  if (data.section === DailySection.None || !row) {
    return (
      <div className="flex flex-col items-start gap-2 px-4 pb-4">
        <p className="text-c16 text-c334155">{data.happened ? `${data.happened}. ${todayContent.gone}` : todayContent.gone}</p>
        <Button variant={ButtonVariant.Secondary} onClick={() => onCleared("")}>
          {todayContent.next}
        </Button>
        {pageLink}
      </div>
    );
  }

  const { action } = row;
  const isVisit = INSPECTION_REASONS.includes(row.reason);
  const done = (message: string, stays = false) => {
    setSheet(null);
    if (!stays) return onCleared(message);
    snackbar.show({ message });
    load();
    onRefresh();
  };
  // Recorded: the message about the visit is offered in the same place.
  const recorded = (said: string, purpose: MessagePurpose) => {
    if (!message) return done(said);
    setSheet(null);
    setVisited({ said, at: Date.now() });
    load({ purpose });
  };
  const turnOn = () =>
    saver.sendHttpRequest({
      requestConfig: { url: `${buyerApi(buyerId)}/switches`, method: HttpMethod.Patch, body: { paymentReminders: true } },
      successRes: () => {
        snackbar.show({ message: todayContent.remindersOn });
        load();
      },
    });

  const open = (which: RowSheet, label: string, main = false) => (
    <Button variant={main ? ButtonVariant.Primary : ButtonVariant.Secondary} className="w-full sm:w-auto" onClick={() => setSheet(which)}>
      {label}
    </Button>
  );
  // The dialler opens and the question waits behind it.
  const call = (main = false) =>
    contact.phoneE164 && (
      <span className="contents" onClick={() => setSheet(RowSheet.Call)}>
        <ButtonLink href={`tel:${contact.phoneE164}`} external variant={main ? ButtonVariant.Primary : ButtonVariant.Secondary} className="w-full sm:w-auto">
          {todayContent.call}
        </ButtonLink>
      </span>
    );

  const mainAction = () => {
    switch (action) {
      case DailyAction.RecordOutcome:
        return open(RowSheet.Outcome, todayContent.howDidItGo, true);
      case DailyAction.GiveToRep:
        return isOwner && open(RowSheet.Rep, todayContent.giveToRep, true);
      case DailyAction.SetNextStep:
        return open(RowSheet.Later, todayContent.setNextStep, true);
      case DailyAction.ChooseDate:
        return open(RowSheet.Later, todayContent.chooseDate, true);
      case DailyAction.OpenInspection:
        return (
          <ButtonLink href={buyerPage(buyerId)} className="w-full sm:w-auto">
            {todayContent.openInspection}
          </ButtonLink>
        );
      case DailyAction.AddPhone:
        return (
          <ButtonLink href={buyerEditPage(buyerId)} className="w-full sm:w-auto">
            {todayContent.addPhone}
          </ButtonLink>
        );
      case DailyAction.CheckPayment:
        return mayVerify && row.saleId ? (
          <ButtonLink href={salePage(row.saleId)} className="w-full sm:w-auto">
            {todayContent.checkPayment}
          </ButtonLink>
        ) : (
          <p className="text-c16 text-c334155">{todayContent.askManager}</p>
        );
      case DailyAction.TurnOnReminders:
        return (
          <Button isLoading={saver.isLoading} className="h-auto min-h-12 w-full py-2 sm:w-auto" onClick={turnOn}>
            {todayContent.turnOnReminders(row.buyer.name)}
          </Button>
        );
      case DailyAction.SendMessage:
        return null;
      case DailyAction.Call:
        return call(true);
    }
  };
  const mainIsLater = action === DailyAction.ChooseDate || action === DailyAction.SetNextStep;
  const mainIsCall = action === DailyAction.Call;
  const mainIsMessage = action === DailyAction.SendMessage;
  const summary = data.brief.find((line) => line.line === BriefLine.Summary);

  return (
    <div className="flex flex-col gap-4 px-4 pb-4">
      <dl aria-label={todayContent.brief} className="flex flex-col gap-1 rounded-c12 bg-cf8fafc p-3 text-c14">
        <div className="flex gap-2">
          <dt className="shrink-0 font-inter-600 text-c334155">{todayContent.stage}</dt>
          <dd className="text-c0f172a">{STAGE_LABELS[row.buyer.stage]}</dd>
        </div>
        {data.brief
          .filter((line) => line !== summary)
          .map((line) => (
            <div key={line.line} className="flex gap-2">
              <dt className="shrink-0 font-inter-600 text-c334155">{BRIEF_LABELS[line.line]}</dt>
              <dd className="min-w-0 break-words text-c0f172a">{line.text}</dd>
            </div>
          ))}
        {summary && (
          <div className="mt-1 flex flex-col gap-1 border-t border-ce2e8f0 pt-2">
            <dt className="flex items-center gap-1.5 font-inter-600 text-c5b21b6">
              <Icon name={IconName.Sparkle} className="size-4" />
              {summary.source ?? BRIEF_LABELS[BriefLine.Summary]}
            </dt>
            <dd className="whitespace-pre-line break-words text-c0f172a">{summary.text}</dd>
          </div>
        )}
      </dl>
      {row.optedOut && <p className="text-c14 text-c334155">{action === DailyAction.OpenInspection ? todayContent.checkVisit : todayContent.noMessage}</p>}
      <FormError message={saver.error} />
      {data.openedByOther && <p className="text-c14 text-c334155">{messageContent.openedByOther(data.openedByOther.name, formatInZone(data.openedByOther.at, organization?.timezone, organization?.locale))}</p>}
      {mainIsMessage && panel}
      <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
        {mainAction()}
        {!mainIsCall && call()}
        {!mainIsMessage && message && !writing && (
          <Button variant={ButtonVariant.Secondary} className="w-full sm:w-auto" onClick={() => setWriting(true)}>
            {messageCardContent.writeOne}
          </Button>
        )}
        {/* A visit can't be put off, only moved or cancelled (15 §4.4). */}
        {!isVisit && !mainIsLater && open(RowSheet.Later, todayContent.later)}
        {row.noRep && isOwner && team && action !== DailyAction.GiveToRep && open(RowSheet.Rep, todayContent.giveToRep)}
      </div>
      {!mainIsMessage && writing && panel}
      {pageLink}
      <Sheet title={(action === DailyAction.SetNextStep ? todayContent.stepTitle : todayContent.laterTitle)(row.buyer.name)} open={sheet === RowSheet.Later} onClose={() => setSheet(null)}>
        <LaterSheet key={JSON.stringify(data.followUp.current)} row={row} data={data} onDone={done} onStale={load} />
      </Sheet>
      <Sheet title={todayContent.callTitle(row.buyer.name)} open={sheet === RowSheet.Call} onClose={() => setSheet(null)}>
        <CallSheet row={row} data={data} onDone={done} onStale={load} />
      </Sheet>
      <Sheet title={todayContent.outcomeTitle(row.buyer.name)} open={sheet === RowSheet.Outcome} onClose={() => setSheet(null)}>
        <OutcomeSheet row={row} data={data} onDone={done} onStale={load} onRecorded={recorded} onClose={() => setSheet(null)} />
      </Sheet>
      {team && (
        <Sheet title={todayContent.repTitle(row.buyer.name)} open={sheet === RowSheet.Rep} onClose={() => setSheet(null)}>
          <RepSheet row={row} team={team} onDone={done} />
        </Sheet>
      )}
    </div>
  );
}
