"use client";

import { useState } from "react";
import Link from "@/components/shared/PageLink";
import { useRouter } from "next/navigation";
import { useSelector } from "react-redux";
import Button from "@/components/shared/Button";
import ButtonLink from "@/components/shared/ButtonLink";
import FormError from "@/components/shared/FormError";
import LoadingState from "@/components/shared/LoadingState";
import PageHeader from "@/components/shared/PageHeader";
import Select from "@/components/shared/Select";
import Spinner from "@/components/shared/Spinner";
import ChatReview, { reviewable } from "@/components/chatImports/ChatReview";
import { useChatImport } from "@/hooks/useChatImport";
import { useHttp } from "@/hooks/useHttp";
import { useHydrated } from "@/hooks/useHydrated";
import { useServerData } from "@/hooks/useServerData";
import { buyerPage } from "@/constants/buyer";
import { CHAT_TIMEZONES, chatImportActionApi, importedMessagesPage } from "@/constants/chatImport";
import { chatImportsContent, ROLE_LABELS } from "@/resources/chatImports";
import { DATE_ORDER_LABELS } from "@/resources/dateOrder";
import { chatCardContent } from "@/resources/chatImportsCard";
import { RootState } from "@/store/redux";
import { ChatImportAnswer, PublicChatImport } from "@/types/chatImport";
import { ServerScreenProps } from "@/types/serverData";
import { formatDateInZone } from "@/utils/format";
import { ButtonVariant, ChatImportStatus, ChatSenderRole, DateOrder, DateOrderFrom, HttpMethod, LoadingShape } from "@/utils/enum";

// /buyers/[id]/chat-import/[importId]: who is who (step 2), then the
// progress while the messages are saved (step 3), then what was saved.
// Doc 10 §8 (18 Part C): the web server usually read it already (`initial`);
// `pending`: its answer is still on its way.
export default function ChatImportDetail({ initial, pending }: ServerScreenProps<[ChatImportAnswer]>) {
  const server = useServerData(initial);
  const { buyerId, answer, setAnswer, refresh, error, reconnecting } = useChatImport(server.first?.[0], server.takeServer, pending);
  // On screen before the scripts run: everything that needs them waits.
  const hydrated = useHydrated();
  if (!answer) return error ? <FormError message={error} /> : <LoadingState message={chatImportsContent.loading} shape={LoadingShape.Form} />;
  const { chatImport } = answer;
  return (
    <fieldset disabled={!hydrated} className="contents">
      <Link href={buyerPage(buyerId)} className="mb-3 inline-flex min-h-12 items-center text-c14 font-inter-600 text-c1a5c48 underline underline-offset-4">
        {chatImportsContent.back}
      </Link>
      {reconnecting && (
        <p role="status" className="mb-3 text-c14 font-inter-600 text-c334155">
          {chatImportsContent.reconnecting}
        </p>
      )}
      {chatImport.status === ChatImportStatus.Parsed ? (
        <WhoIsWho chatImport={chatImport} onAnswer={setAnswer} buyerId={buyerId} />
      ) : chatImport.working ? (
        <ChatProgress chatImport={chatImport} />
      ) : reviewable(chatImport) ? (
        <ChatReview chatImport={chatImport} buyerId={buyerId} onAnswer={setAnswer} onRefresh={() => void refresh()} />
      ) : (
        <ChatImportOutcome chatImport={chatImport} buyerId={buyerId} />
      )}
    </fieldset>
  );
}

function WhoIsWho({ chatImport, onAnswer, buyerId }: { chatImport: PublicChatImport; onAnswer: (answer: ChatImportAnswer) => void; buyerId: string }) {
  const router = useRouter();
  const organization = useSelector((state: RootState) => state.auth.organization);
  const save = useHttp();
  const discard = useHttp();
  const [roles, setRoles] = useState<Record<number, ChatSenderRole | undefined>>(() => Object.fromEntries(chatImport.senders.map((sender) => [sender.index, sender.suggestedRole])));
  const [dateOrder, setDateOrder] = useState<DateOrder>(chatImport.dateOrder);
  const [timezone, setTimezone] = useState(chatImport.timezone);
  const [showLines, setShowLines] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const askDate = chatImport.dateOrderFrom !== DateOrderFrom.File;
  const zones = [...new Set([chatImport.timezone, organization?.timezone, ...CHAT_TIMEZONES].filter((zone): zone is string => Boolean(zone)))];

  const submit = () => {
    setProblem(null);
    const chosen = chatImport.senders.map((sender) => ({ index: sender.index, role: roles[sender.index] }));
    if (chosen.some((row) => !row.role)) return setProblem(chatImportsContent.chooseEveryone);
    if (chosen.filter((row) => row.role === ChatSenderRole.Buyer).length !== 1) return setProblem(chatImportsContent.chooseOneBuyer);
    void save.sendHttpRequest({
      requestConfig: {
        url: chatImportActionApi(chatImport.id, "confirm"),
        method: HttpMethod.Post,
        body: { roles: chosen, ...(askDate && { dateOrder }), ...(timezone !== chatImport.timezone && { timezone }) },
      },
      successRes: (res) => onAnswer(res.data.data as ChatImportAnswer),
    });
  };

  const discardImport = () => {
    if (!window.confirm(chatImportsContent.confirmDiscard)) return;
    void discard.sendHttpRequest({
      requestConfig: { url: chatImportActionApi(chatImport.id, "discard"), method: HttpMethod.Post },
      successRes: () => router.push(buyerPage(buyerId)),
    });
  };

  const busy = save.isLoading || discard.isLoading;
  return (
    <>
      <PageHeader title={chatImportsContent.whoTitle} description={chatImportsContent.whoDescription} />
      <form
        aria-label={chatImportsContent.whoTitle}
        onSubmit={(event) => {
          event.preventDefault();
          submit();
        }}
        className="flex max-w-2xl flex-col gap-5 rounded-c12 border border-ce2e8f0 bg-cffffff p-4 shadow-card sm:p-6"
        noValidate
      >
        <FormError message={problem ?? save.error ?? discard.error} />
        {chatImport.group && <p className="rounded-c12 bg-cf8fafc p-3 text-c14 text-c334155">{chatImportsContent.groupNotice}</p>}
        {chatImport.senders.map((sender, position) => (
          // The divider is on a wrapper: a fieldset draws its border through its legend (closing correction 2.3).
          <div key={sender.index} className={position > 0 ? "border-t border-cf1f5f9 pt-4" : undefined}>
            <fieldset className="flex min-w-0 flex-col gap-1">
              <legend className="text-c16 font-inter-600 text-c0f172a wrap-break-word">
                {sender.label} <span className="font-inter-400 text-c5b6b80">· {chatImportsContent.messagesFrom(sender.messageCount)}</span>
              </legend>
              {sender.suggestedRole && sender.why && (
                <p className="text-c14 text-c5b21b6">
                  {chatImportsContent.suggested}: {ROLE_LABELS[sender.suggestedRole]} ({sender.why})
                </p>
              )}
              <div className="grid grid-cols-1 gap-1 sm:grid-cols-3">
                {Object.values(ChatSenderRole).map((role) => (
                  <label key={role} className="flex min-h-12 items-center gap-3 text-c16 text-c0f172a">
                    <input
                      type="radio"
                      name={`sender-${sender.index}`}
                      value={role}
                      checked={roles[sender.index] === role}
                      onChange={() => setRoles((current) => ({ ...current, [sender.index]: role }))}
                      className="size-5 accent-c5b21b6"
                    />
                    {ROLE_LABELS[role]}
                  </label>
                ))}
              </div>
            </fieldset>
          </div>
        ))}
        <p className="text-c14 text-c334155">{chatImportsContent.othersNotice}</p>
        {askDate && (
          <fieldset className="flex flex-col gap-1">
            <legend className="text-c14 font-inter-500 text-c0f172a">{chatImportsContent.dateQuestion}</legend>
            {chatImport.dateExample && <p className="text-c14 text-c5b6b80">{chatImportsContent.dateExample(chatImport.dateExample)}</p>}
            {Object.values(DateOrder).map((order) => (
              <label key={order} className="flex min-h-12 items-center gap-3 text-c16 text-c0f172a">
                <input type="radio" name="dateOrder" value={order} checked={dateOrder === order} onChange={() => setDateOrder(order)} className="size-5 accent-c5b21b6" />
                {DATE_ORDER_LABELS[order]}
              </label>
            ))}
          </fieldset>
        )}
        <div className="flex flex-col gap-1">
          <Select label={chatImportsContent.timezone} value={timezone} onChange={(event) => setTimezone(event.target.value)} options={zones.map((zone) => ({ value: zone, label: zone.replace(/_/g, " ") }))} />
          <p className="text-c14 text-c5b6b80">{chatImportsContent.timezoneHint}</p>
        </div>
        <ul className="flex flex-col gap-1 text-c14 text-c334155">
          <li>{chatImportsContent.countsLine(chatImport.counts.messages)}</li>
          {chatImport.counts.mediaLeftOut > 0 && <li>{chatImportsContent.mediaLine(chatImport.counts.mediaLeftOut)}</li>}
          {chatImport.counts.overLimit > 0 && <li>{chatImportsContent.overLimit(chatImport.counts.overLimit)}</li>}
          {chatImport.counts.unreadable > 0 && (
            <li className="flex flex-col gap-1">
              <span className="flex flex-wrap items-center gap-2">
                {chatImportsContent.unreadableLine(chatImport.counts.unreadable)}
                {chatImport.unreadableLines.length > 0 && (
                  <button type="button" onClick={() => setShowLines((shown) => !shown)} className="inline-flex min-h-12 items-center text-c14 font-inter-600 text-c1a5c48 underline underline-offset-4" aria-expanded={showLines}>
                    {showLines ? chatImportsContent.hideUnreadable : chatImportsContent.showUnreadable}
                  </button>
                )}
              </span>
              {showLines && (
                <ol className="flex flex-col gap-1 rounded-c12 bg-cf8fafc p-3">
                  {chatImport.unreadableLines.map((line) => (
                    <li key={line.line} className="text-c14 text-c334155 wrap-break-word">
                      <span className="font-inter-600">{chatImportsContent.lineNumber(line.line)}</span>
                      {line.text ? `: ${line.text}` : ""}
                    </li>
                  ))}
                </ol>
              )}
            </li>
          )}
        </ul>
        <div className="grid grid-cols-1 gap-2 sm:flex">
          <Button type="submit" isLoading={save.isLoading} disabled={busy} className="bg-c5b21b6 hover:bg-c5b21b6/90">
            {chatImportsContent.save}
          </Button>
          <Button type="button" variant={ButtonVariant.Secondary} isLoading={discard.isLoading} disabled={busy} onClick={discardImport}>
            {chatImportsContent.discard}
          </Button>
        </div>
      </form>
    </>
  );
}

function ChatProgress({ chatImport }: { chatImport: PublicChatImport }) {
  const saving = chatImport.status === ChatImportStatus.Saving;
  const done = chatImport.progress?.done ?? 0;
  const total = chatImport.progress?.total ?? 0;
  return (
    <div role="status" aria-live="polite" className="flex max-w-2xl flex-col gap-3 rounded-c12 border border-ce2e8f0 bg-cffffff p-4 shadow-card sm:p-6">
      <p className="flex items-center gap-2 text-c16 font-inter-600 text-c0f172a">
        <Spinner className="size-4" />
        {saving ? chatImportsContent.saving(done, total) : chatImportsContent.aiReading}
      </p>
      {saving && total > 0 && <progress value={done} max={total} aria-hidden className="h-2 w-full overflow-hidden rounded-full accent-c5b21b6" />}
      <p className="text-c14 text-c334155">{chatImportsContent.canLeave}</p>
    </div>
  );
}

function ChatImportOutcome({ chatImport, buyerId }: { chatImport: PublicChatImport; buyerId: string }) {
  const organization = useSelector((state: RootState) => state.auth.organization);
  const day = (value?: string) => (value ? formatDateInZone(value, organization?.timezone, organization?.locale) : "");
  const lines: string[] = [];
  if (chatImport.status === ChatImportStatus.Failed) lines.push(chatImportsContent.failed);
  else if (chatImport.status === ChatImportStatus.Discarded) lines.push(chatImportsContent.discarded);
  else {
    if (chatImport.counts.added === 0 && chatImport.confirmedAt) lines.push(chatImportsContent.nothingNew);
    else lines.push(chatImportsContent.savedLine(chatImport.counts.added, chatImport.counts.alreadySaved));
    if (chatImport.firstMessageAt && chatImport.lastMessageAt) lines.push(chatCardContent.timelineDates(day(chatImport.firstMessageAt), day(chatImport.lastMessageAt)));
    if (chatImport.counts.others > 0) lines.push(chatImportsContent.othersLeftOut(chatImport.counts.others));
  }
  if (chatImport.status === ChatImportStatus.Removed) lines.push(chatImportsContent.removedLine(chatImport.removedBy?.name ?? "", chatImport.removeReason ?? ""));
  return (
    <>
      <PageHeader title={chatImportsContent.savedTitle} />
      <div className="flex max-w-2xl flex-col gap-3 rounded-c12 border border-ce2e8f0 bg-cffffff p-4 shadow-card sm:p-6">
        {lines.map((line) => (
          <p key={line} className="text-c16 text-c0f172a">
            {line}
          </p>
        ))}
        <div className="grid grid-cols-1 gap-2 sm:flex">
          <ButtonLink href={buyerPage(buyerId)}>{chatImportsContent.backToBuyer}</ButtonLink>
          {chatImport.counts.added > 0 && chatImport.status !== ChatImportStatus.Removed && (
            <ButtonLink href={importedMessagesPage(buyerId)} variant={ButtonVariant.Secondary}>
              {chatCardContent.viewMessages}
            </ButtonLink>
          )}
        </div>
      </div>
    </>
  );
}
