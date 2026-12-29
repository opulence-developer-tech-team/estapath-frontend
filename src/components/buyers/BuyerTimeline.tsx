"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useSelector } from "react-redux";
import BuyerCard from "@/components/buyers/BuyerCard";
import TimelineComposer from "@/components/buyers/TimelineComposer";
import StatusBadge from "@/components/shared/StatusBadge";
import Button from "@/components/shared/Button";
import EmptyState from "@/components/shared/EmptyState";
import FormError from "@/components/shared/FormError";
import LoadingState from "@/components/shared/LoadingState";
import { useHttp } from "@/hooks/useHttp";
import { buyerApi } from "@/constants/buyer";
import { CALL_DIRECTION_LABELS, CALL_OUTCOME_LABELS, LOST_REASON_LABELS, STAGE_LABELS, SWITCH_LABELS, buyersContent, timelineContent } from "@/resources/buyers";
import { RootState } from "@/store/redux";
import { BuyerTimelineProps, TimelineEntry, TimelinePage } from "@/types/buyer";
import { formatCalendarDate, formatDateInZone, formatInZone, fullName } from "@/utils/format";
import { messagesApi } from "@/constants/today";
import { importedMessagesPage } from "@/constants/chatImport";
import Link from "@/components/shared/PageLink";
import { sharedContent } from "@/resources/shared";
import { chatCardContent } from "@/resources/chatImportsCard";
import { salesCardContent } from "@/resources/salesCard";
import { CHANNEL_NAMES, PURPOSE_LABELS, messageCardContent } from "@/resources/messagesCard";
import { INSPECTION_STATUS_LABELS, INSPECTION_TYPE_LABELS, INTEREST_LABELS, inspectionCardContent } from "@/resources/inspectionsCard";
import { cn } from "@/lib/utils";
import { formatMoney } from "@/utils/money";
import { BadgeTone, BuyerStage, ButtonVariant, CapturedVia, DraftSource, InspectionStatus, InspectionType, InterestLevel, HttpMethod, LostReason, Role, SystemEventType, TimelineKind } from "@/utils/enum";

// What happened, in words.
const describe = (entry: TimelineEntry, zone?: { timezone?: string; locale?: string }): string[] => {
  const data = entry.data ?? {};
  const stage = (value: unknown) => STAGE_LABELS[value as BuyerStage] ?? String(value);
  if (entry.kind === TimelineKind.InternalNote) return [entry.body ?? ""];
  if (entry.kind === TimelineKind.Call && entry.call) {
    const minutes = entry.call.durationSeconds ? Math.max(1, Math.round(entry.call.durationSeconds / 60)) : undefined;
    return [
      timelineContent.callLine(CALL_DIRECTION_LABELS[entry.call.direction], CALL_OUTCOME_LABELS[entry.call.outcome], minutes),
      ...(entry.call.notes ? [entry.call.notes] : []),
    ];
  }
  if (entry.kind === TimelineKind.ConversationMessage && entry.message) {
    const { channel, purpose, body, draftSource, edited, notSent, buyerAsked, statementOn } = entry.message;
    const which = entry.receipt?.number ?? (statementOn && formatCalendarDate(statementOn, zone?.locale));
    return [
      body,
      which
        ? messageCardContent.aboutReceipt(CHANNEL_NAMES[channel], PURPOSE_LABELS[purpose], which)
        : messageCardContent.about(CHANNEL_NAMES[channel], PURPOSE_LABELS[purpose], draftSource === DraftSource.Ai, edited),
      ...(buyerAsked ? [messageCardContent.buyerAsked] : []),
      ...(notSent ? [messageCardContent.notSentMark(notSent.by, formatDateInZone(notSent.at, zone?.timezone, zone?.locale))] : []),
    ];
  }
  switch (entry.eventType) {
    case SystemEventType.BuyerCreated:
      return [timelineContent.buyerCreated(stage(data.stage))];
    case SystemEventType.StageChanged:
      return [
        timelineContent.stageChanged(stage(data.from), stage(data.to)),
        ...(data.via === "inspection" ? [timelineContent.byInspection] : data.via === "inspection_undone" ? [timelineContent.markUndone] : []),
        ...(data.lostReason ? [timelineContent.lostBecause(LOST_REASON_LABELS[data.lostReason as LostReason])] : []),
      ];
    case SystemEventType.Assigned:
      return [
        data.toUserName ? timelineContent.assignedTo(String(data.toUserName)) : timelineContent.unassigned,
        ...(data.fromUserName ? [timelineContent.was(String(data.fromUserName))] : []),
      ];
    case SystemEventType.SwitchChanged:
      return [timelineContent.switchChanged(SWITCH_LABELS[String(data.switch)] ?? String(data.switch), Boolean(data.on))];
    case SystemEventType.MessageMarkedNotSent:
      return [messageCardContent.corrected];
    case SystemEventType.ToldReceiptInvalid:
      return [messageCardContent.toldInvalid(entry.receipt?.number ?? "")];
    case SystemEventType.ToldDayChanged:
      return [messageCardContent.toldDay];
    case SystemEventType.NoteHidden:
      return [timelineContent.noteHidden];
    case SystemEventType.InspectionScheduled: {
      const kind = INSPECTION_TYPE_LABELS[data.type as InspectionType] ?? String(data.type);
      const estate = String(data.estateName ?? "");
      return [
        data.rescheduled ? timelineContent.inspectionRebooked(kind, estate) : timelineContent.inspectionBooked(kind, estate),
        timelineContent.inspectionFor(formatInZone(String(data.scheduledAt), zone?.timezone, zone?.locale)),
      ];
    }
    case SystemEventType.InspectionStatusChanged:
      // A mark made by mistake at a group day (17 §B4).
      if (data.undone) return [data.removed ? timelineContent.arrivalUndone : timelineContent.markUndone];
      return [
        timelineContent.inspectionStatus(INSPECTION_STATUS_LABELS[data.status as InspectionStatus]?.toLowerCase() ?? String(data.status)),
        ...(data.arrived ? [timelineContent.arrived] : []),
        ...(data.late ? [timelineContent.markedLate(formatInZone(String(data.tappedAt), zone?.timezone, zone?.locale))] : []),
        ...(data.interestLevel ? [inspectionCardContent.interestLine(INTEREST_LABELS[data.interestLevel as InterestLevel])] : []),
      ];
    case SystemEventType.InspectionOutcomeAdded:
      return [timelineContent.outcomeAdded, ...(data.interestLevel ? [inspectionCardContent.interestLine(INTEREST_LABELS[data.interestLevel as InterestLevel])] : [])];
    case SystemEventType.CampaignDetected:
      return [
        timelineContent.campaignFound(String(data.campaignName ?? ""), String(data.refCode ?? "")),
        data.capturedVia === CapturedVia.RefCodeInMessage ? timelineContent.foundInMessage : timelineContent.chosenByHand,
      ];
    case SystemEventType.SaleCreated: {
      const money = (minor: unknown) => formatMoney(Number(minor), String(data.currency), zone?.locale);
      return [
        timelineContent.saleCreated(String(data.unitLabel ?? ""), money(data.priceMinor)),
        timelineContent.saleTerms(String(data.plan ?? ""), Number(data.instalments ?? 0)),
        ...(Number(data.appliedMinor) > 0 ? [timelineContent.unappliedUsed(money(data.appliedMinor))] : []),
      ];
    }
    case SystemEventType.SalePlanChanged: {
      const money = (minor: unknown) => formatMoney(Number(minor), String(data.currency), zone?.locale);
      const from = (data.from ?? {}) as Record<string, unknown>;
      const to = (data.to ?? {}) as Record<string, unknown>;
      return [
        timelineContent.salePlanChanged(money(from.priceMinor), money(to.priceMinor)),
        timelineContent.salePlanTerms(String(from.plan ?? ""), String(to.plan ?? "")),
        ...(data.reason ? [timelineContent.reason(String(data.reason))] : []),
      ];
    }
    case SystemEventType.SaleReallocated: {
      const money = (minor: unknown) => formatMoney(Number(minor), String(data.currency), zone?.locale);
      const name = (sequence: unknown) => (Number(sequence) === 0 ? salesCardContent.deposit.toLowerCase() : salesCardContent.instalment(Number(sequence)).toLowerCase());
      return [timelineContent.saleReallocated(money(data.amountMinor), name(data.fromSequence), name(data.toSequence)), ...(data.reason ? [timelineContent.reason(String(data.reason))] : [])];
    }
    case SystemEventType.SaleCancelled: {
      const money = (minor: unknown) => formatMoney(Number(minor), String(data.currency), zone?.locale);
      return [
        timelineContent.saleCancelled,
        ...(data.reason ? [timelineContent.reason(String(data.reason))] : []),
        ...(Number(data.paidMinor) > 0 ? [timelineContent.paidOnSale(money(data.paidMinor))] : []),
      ];
    }
    case SystemEventType.ChatImported: {
      const day = (value: unknown) => (value ? formatDateInZone(String(value), zone?.timezone, zone?.locale) : "");
      return [chatCardContent.timelineImported(Number(data.added ?? 0)), ...(data.from && data.to ? [chatCardContent.timelineDates(day(data.from), day(data.to))] : [])];
    }
    case SystemEventType.ChatImportRemoved:
      return [chatCardContent.timelineRemoved(String(data.reason ?? ""))];
    case SystemEventType.SuggestionAccepted:
      return [chatCardContent.timelineAccepted];
    case SystemEventType.OptedOut:
      return [chatCardContent.timelineOptedOut];
    case SystemEventType.OptOutUndone:
      return [chatCardContent.timelineOptOutUndone(String(data.reason ?? ""))];
    case SystemEventType.UnappliedApplied:
      return [timelineContent.unappliedUsed(formatMoney(Number(data.appliedMinor), String(data.currency), zone?.locale))];
    default:
      return [String(entry.eventType ?? entry.kind)];
  }
};

// The buyer's timeline, newest first, a page at a time.
// Doc 10 §8: `initial` is the web server's first page, for the first render
// only; a note, a call or "Show more" reads in the browser as before.
export default function BuyerTimeline({ buyerId, version, onLogged, onUndone, initial }: BuyerTimelineProps) {
  const organization = useSelector((state: RootState) => state.auth.organization);
  const userId = useSelector((state: RootState) => state.auth.user?.id);
  const { sendHttpRequest, isLoading, error } = useHttp();
  const hide = useHttp();
  const note = useHttp();
  const user = useSelector((state: RootState) => state.auth.user);
  const [noteBack, setNoteBack] = useState<{ body: string; error: string; at: number } | null>(null);
  const [entries, setEntries] = useState<TimelineEntry[] | null>(initial?.events ?? null);
  const [nextCursor, setNextCursor] = useState<string | null>(initial?.nextCursor ?? null);
  const fromServer = useRef(Boolean(initial));
  // Notes added on this page (still saving, or saved): a timeline read before
  // they were saved can arrive after them, and must not take them away.
  const added = useRef(new Set<string>());

  const load = useCallback(
    (cursor?: string) =>
      sendHttpRequest({
        requestConfig: { url: `${buyerApi(buyerId)}/timeline`, method: HttpMethod.Get, params: cursor ? { cursor } : undefined },
        successRes: (res) => {
          const page = res.data.data as TimelinePage;
          setEntries((current) => {
            if (cursor && current) return [...current, ...page.events];
            const arrived = new Set(page.events.map((entry) => entry.id));
            const kept = (current ?? []).filter((entry) => added.current.has(entry.id) && !arrived.has(entry.id));
            return [...kept, ...page.events];
          });
          setNextCursor(page.nextCursor);
        },
      }),
    [sendHttpRequest, buyerId]
  );

  useEffect(() => {
    if (fromServer.current) {
      fromServer.current = false;
      return;
    }
    load();
  }, [load, version]);

  // Part B: a note shows at once, marked "Saving…", and is swapped for the
  // saved one when the server answers. Refused: it comes off the timeline
  // and back into the box with the reason. Never used for money.
  const addNote = async (body: string) => {
    const temporary: TimelineEntry = {
      id: `pending-${Date.now()}`,
      kind: TimelineKind.InternalNote,
      occurredAt: new Date().toISOString(),
      actorType: "user",
      actorUserId: user?.id,
      actorName: user ? fullName(user) : undefined,
      body,
      pending: true,
    };
    setNoteBack(null);
    added.current.add(temporary.id);
    setEntries((current) => [temporary, ...(current ?? [])]);
    const outcome: { saved?: TimelineEntry; refusal?: string; timedOut?: boolean } = {};
    await note.sendHttpRequest({
      requestConfig: { url: `${buyerApi(buyerId)}/notes`, method: HttpMethod.Post, body: { body } },
      successRes: (res) => {
        outcome.saved = res.data.data.event as TimelineEntry;
      },
      errorRes: (res) => {
        outcome.refusal = res.data?.description;
      },
      onTimeout: () => {
        outcome.timedOut = true;
      },
    });
    const { saved } = outcome;
    added.current.delete(temporary.id);
    if (saved) {
      added.current.add(saved.id);
      setEntries((current) => {
        const rest = (current ?? []).filter((row) => row.id !== temporary.id && row.id !== saved.id);
        // In its place, or at the top if a timeline read replaced it meanwhile.
        const at = (current ?? []).findIndex((row) => row.id === temporary.id);
        return at === -1 ? [saved, ...rest] : [...rest.slice(0, at), saved, ...rest.slice(at)];
      });
      return;
    }
    setEntries((current) => current?.filter((row) => row.id !== temporary.id) ?? null);
    if (outcome.timedOut) {
      // It may have been saved: read the timeline again. Saving the same
      // note again reuses the same key, so it is never saved twice.
      load();
      setNoteBack({ body, error: sharedContent.maybeSaved, at: Date.now() });
      return;
    }
    // No answer at all is almost always the connection.
    setNoteBack({ body, error: outcome.refusal ?? sharedContent.networkError, at: Date.now() });
  };

  const hideNote = (noteId: string) => {
    if (!window.confirm(buyersContent.confirmHideNote)) return;
    hide.sendHttpRequest({
      requestConfig: { url: `${buyerApi(buyerId)}/notes/${noteId}/hide`, method: HttpMethod.Post },
      successRes: () => {
        // Hidden: the next timeline read leaves it out, and so does this page.
        added.current.delete(noteId);
        onLogged();
      },
    });
  };

  // Logged by mistake: it stays, marked (15 §8.3); the buyer may go back.
  const undo = (eventId: string) => {
    if (!window.confirm(messageCardContent.confirmUndo)) return;
    hide.sendHttpRequest({
      requestConfig: { url: `${messagesApi(buyerId)}/${eventId}/not-sent`, method: HttpMethod.Post },
      successRes: () => onUndone(),
    });
  };
  const mayUndo = (entry: TimelineEntry) => entry.message && !entry.message.notSent && (entry.actorUserId === userId || user?.role === Role.OwnerAdmin);

  return (
    <BuyerCard id="buyer-timeline" title={buyersContent.timelineTitle}>
      <TimelineComposer buyerId={buyerId} onLogged={onLogged} onNote={(body) => void addNote(body)} noteBack={noteBack} />
      <FormError message={error ?? hide.error} />
      {!entries && !error && <LoadingState message={buyersContent.loadingBuyer} />}
      {entries && entries.length === 0 && <EmptyState message={buyersContent.timelineEmpty} />}
      {entries && entries.length > 0 && (
        <ol aria-label={buyersContent.timelineTitle} className="flex flex-col divide-y divide-cf1f5f9">
          {entries.map((entry) => {
            const [headline, ...more] = describe(entry, organization ?? undefined);
            const note = entry.kind === TimelineKind.InternalNote;
            const badge = note ? buyersContent.noteBadge : entry.kind === TimelineKind.Call ? buyersContent.callBadge : entry.message ? messageCardContent.badge : null;
            return (
              <li key={entry.id} className={cn("flex flex-col gap-1 py-3 first:pt-0 last:pb-0", entry.pending && "opacity-70")} aria-busy={entry.pending || undefined}>
                {badge && (
                  <span className="flex items-center justify-between gap-2">
                    <StatusBadge label={badge} tone={note ? BadgeTone.Pending : BadgeTone.Neutral} />
                    {note && entry.actorUserId === userId && !entry.pending && (
                      <button
                        type="button"
                        onClick={() => hideNote(entry.id)}
                        disabled={hide.isLoading}
                        aria-label={`${buyersContent.hideNote}: ${headline.slice(0, 40)}`}
                        className="inline-flex min-h-11 items-center px-2 text-c14 font-inter-600 text-c1a5c48 underline underline-offset-4 disabled:opacity-60"
                      >
                        {buyersContent.hideNote}
                      </button>
                    )}
                    {mayUndo(entry) && (
                      <button
                        type="button"
                        onClick={() => undo(entry.id)}
                        disabled={hide.isLoading}
                        className="inline-flex min-h-12 items-center px-2 text-c14 font-inter-600 text-c1a5c48 underline underline-offset-4 disabled:opacity-60"
                      >
                        {messageCardContent.undo}
                      </button>
                    )}
                  </span>
                )}
                <span className="text-c16 text-c0f172a whitespace-pre-line wrap-break-word">{headline}</span>
                {more.map((line) => (
                  <span key={line} className="text-c14 text-c334155 whitespace-pre-line wrap-break-word">
                    {line}
                  </span>
                ))}
                {entry.eventType === SystemEventType.ChatImported && (
                  <Link href={importedMessagesPage(buyerId)} className="inline-flex min-h-12 items-center self-start text-c14 font-inter-600 text-c1a5c48 underline underline-offset-4">
                    {chatCardContent.viewMessages}
                  </Link>
                )}
                <span className="text-c14 tabular-nums text-c5b6b80">
                  {entry.actorName ?? timelineContent.system} · {entry.pending ? <span role="status">{buyersContent.noteSaving}</span> : formatInZone(entry.occurredAt, organization?.timezone, organization?.locale)}
                </span>
              </li>
            );
          })}
        </ol>
      )}
      {nextCursor && (
        <Button variant={ButtonVariant.Secondary} className="self-start" isLoading={isLoading} onClick={() => load(nextCursor)}>
          {buyersContent.timelineMore}
        </Button>
      )}
    </BuyerCard>
  );
}
