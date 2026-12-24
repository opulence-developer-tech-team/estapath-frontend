"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSelector } from "react-redux";
import Button from "@/components/shared/Button";
import EmptyState from "@/components/shared/EmptyState";
import FormError from "@/components/shared/FormError";
import LoadingState from "@/components/shared/LoadingState";
import PageHeader from "@/components/shared/PageHeader";
import StatusBadge from "@/components/shared/StatusBadge";
import TextArea from "@/components/shared/TextArea";
import { useBuyer } from "@/hooks/useBuyer";
import { useHttp } from "@/hooks/useHttp";
import { buyerPage } from "@/constants/buyer";
import { CHAT_REMOVE_REASON_MAX, buyerChatImportsApi, buyerImportedMessagesApi, chatImportActionApi } from "@/constants/chatImport";
import { acceptedLine, chatImportsContent, MARKER_LABELS, ROLE_LABELS } from "@/resources/chatImports";
import { placeholders } from "@/resources/placeholders";
import { RootState } from "@/store/redux";
import { AcceptedFromImport, ChatImportAnswer, ImportedMessage, ImportedMessagesPage, PublicChatImport } from "@/types/chatImport";
import { formatDateInZone, formatInZone } from "@/utils/format";
import { BadgeTone, ButtonVariant, ChatImportStatus, ChatMarker, ChatSenderRole, HttpMethod, LoadingShape } from "@/utils/enum";

// The imports whose messages show (13 §4.9): not removed, and saved.
const SHOWN = new Set([ChatImportStatus.Saving, ChatImportStatus.Reading, ChatImportStatus.ReadyForReview, ChatImportStatus.Reviewed, ChatImportStatus.Abandoned, ChatImportStatus.Failed]);

// /buyers/[id]/messages: the buyer's imported WhatsApp messages, 50 a page,
// newest first, apart from the timeline; per import, Remove this import.
export default function ImportedMessages() {
  const { id, buyer, error } = useBuyer();
  const organization = useSelector((state: RootState) => state.auth.organization);
  const list = useHttp();
  const page = useHttp();
  const [imports, setImports] = useState<PublicChatImport[] | null>(null);
  const [messages, setMessages] = useState<ImportedMessage[] | null>(null);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [done, setDone] = useState<{ message: string; accepted: AcceptedFromImport[] } | null>(null);

  const load = useCallback(
    (cursor?: string) =>
      page.sendHttpRequest({
        requestConfig: { url: buyerImportedMessagesApi(id), method: HttpMethod.Get, params: cursor ? { cursor } : undefined },
        successRes: (res) => {
          const data = res.data.data as ImportedMessagesPage;
          setMessages((current) => (cursor && current ? [...current, ...data.messages] : data.messages));
          setNextCursor(data.nextCursor);
        },
      }),
    [page.sendHttpRequest, id] // eslint-disable-line react-hooks/exhaustive-deps
  );
  const loadImports = useCallback(
    () =>
      list.sendHttpRequest({
        requestConfig: { url: buyerChatImportsApi(id), method: HttpMethod.Get },
        successRes: (res) => setImports((res.data.data.imports as PublicChatImport[]).filter((row) => SHOWN.has(row.status))),
      }),
    [list.sendHttpRequest, id] // eslint-disable-line react-hooks/exhaustive-deps
  );

  useEffect(() => {
    void load();
    void loadImports();
  }, [load, loadImports]);

  if (!buyer) return error ? <FormError message={error} /> : <LoadingState message={chatImportsContent.loading} shape={LoadingShape.List} />;
  const zone = organization?.timezone;
  const locale = organization?.locale;
  const day = (value?: string) => (value ? formatDateInZone(value, zone, locale) : "");

  const removed = (answer: ChatImportAnswer) => {
    setDone({ message: chatImportsContent.removed, accepted: answer.accepted ?? [] });
    void load();
    void loadImports();
  };

  return (
    <div data-ui-m>
      <Link href={buyerPage(id)} className="mb-3 inline-flex min-h-12 items-center text-c14 font-inter-600 text-c1a5c48 underline underline-offset-4">
        {chatImportsContent.back}
      </Link>
      <PageHeader title={chatImportsContent.messagesTitle} description={chatImportsContent.messagesDescription(buyer.name)} />
      <div className="flex flex-col gap-4">
        <FormError message={list.error ?? page.error} />
        {done && (
          <div role="status" className="flex flex-col gap-2 rounded-c12 border border-ce2e8f0 bg-cffffff p-4 shadow-card">
            <p className="text-c16 font-inter-600 text-c0f172a">{done.message}</p>
            {done.accepted.length > 0 && (
              <>
                <p className="text-c14 text-c334155">{chatImportsContent.acceptedTitle}</p>
                <ul className="list-disc pl-5 text-c14 text-c334155">
                  {done.accepted.map((row) => (
                    <li key={row.id}>{acceptedLine(row.kind, row.status)}</li>
                  ))}
                </ul>
                <Link href={buyerPage(id)} className="inline-flex min-h-12 items-center self-start text-c14 font-inter-600 text-c1a5c48 underline underline-offset-4">
                  {chatImportsContent.backToBuyer}
                </Link>
              </>
            )}
          </div>
        )}
        {imports && imports.length > 0 && (
          <section aria-labelledby="chat-imports-title" className="flex flex-col gap-3 rounded-c12 border border-ce2e8f0 bg-cffffff p-4 shadow-card sm:p-5">
            <h2 id="chat-imports-title" className="text-c18 font-inter-700 text-c0f172a">
              {chatImportsContent.importsTitle}
            </h2>
            <ul className="flex flex-col divide-y divide-cf1f5f9">
              {imports.map((row) => (
                <ImportRow key={row.id} row={row} buyerName={buyer.name} day={day} onRemoved={removed} />
              ))}
            </ul>
          </section>
        )}
        <section aria-label={chatImportsContent.messagesTitle} className="flex flex-col gap-3 rounded-c12 border border-ce2e8f0 bg-cffffff p-4 shadow-card sm:p-5">
          {!messages && !page.error && <LoadingState message={chatImportsContent.loading} />}
          {messages && messages.length === 0 && <EmptyState message={chatImportsContent.noMessages} />}
          {messages && messages.length > 0 && (
            <ol className="flex flex-col divide-y divide-cf1f5f9">
              {messages.map((message) => (
                <li key={message.id} className="flex flex-col gap-1 py-3 first:pt-0 last:pb-0">
                  <span className="flex flex-wrap items-center gap-2">
                    <span className="text-c14 font-inter-600 text-c0f172a wrap-break-word">{message.senderLabel}</span>
                    <StatusBadge label={ROLE_LABELS[message.senderRole]} tone={message.senderRole === ChatSenderRole.Buyer ? BadgeTone.Pending : BadgeTone.Neutral} />
                  </span>
                  {message.marker && message.marker !== ChatMarker.Continued ? (
                    <span className="text-c16 text-c5b6b80">{MARKER_LABELS[message.marker]}</span>
                  ) : (
                    <span className="text-c16 text-c0f172a whitespace-pre-line wrap-break-word">
                      {message.marker === ChatMarker.Continued && <span className="text-c5b6b80">{MARKER_LABELS[ChatMarker.Continued]} </span>}
                      {message.body}
                      {message.edited && <span className="text-c5b6b80"> {chatImportsContent.edited}</span>}
                    </span>
                  )}
                  <span className="text-c14 tabular-nums text-c5b6b80">{formatInZone(message.sentAt, zone, locale)}</span>
                </li>
              ))}
            </ol>
          )}
          {nextCursor && (
            <Button variant={ButtonVariant.Secondary} className="self-start" isLoading={page.isLoading} onClick={() => void load(nextCursor)}>
              {chatImportsContent.older}
            </Button>
          )}
        </section>
      </div>
    </div>
  );
}

// One import, with Remove this import: what will happen, the reason, then Remove.
function ImportRow({ row, buyerName, day, onRemoved }: { row: PublicChatImport; buyerName: string; day: (value?: string) => string; onRemoved: (answer: ChatImportAnswer) => void }) {
  const remove = useHttp();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [problem, setProblem] = useState<string | null>(null);
  const reasonId = `remove-reason-${row.id}`;

  const submit = () => {
    setProblem(null);
    if (reason.trim().length < 3) return setProblem(chatImportsContent.reasonShort);
    void remove.sendHttpRequest({
      requestConfig: { url: chatImportActionApi(row.id, "remove"), method: HttpMethod.Post, body: { reason: reason.trim() } },
      successRes: (res) => onRemoved(res.data.data as ChatImportAnswer),
    });
  };

  return (
    <li className="flex flex-col gap-2 py-3 first:pt-0 last:pb-0">
      <span className="text-c16 text-c0f172a">{chatImportsContent.importLine(row.counts.added, day(row.firstMessageAt), day(row.lastMessageAt))}</span>
      <span className="text-c14 text-c5b6b80">{chatImportsContent.importBy(row.createdBy.name ?? "", day(row.createdAt))}</span>
      {row.canRemove && !open && (
        <Button variant={ButtonVariant.Secondary} className="self-start" onClick={() => setOpen(true)}>
          {chatImportsContent.remove}
        </Button>
      )}
      {open && (
        <form
          aria-label={chatImportsContent.removeTitle}
          onSubmit={(event) => {
            event.preventDefault();
            submit();
          }}
          className="flex flex-col gap-3 rounded-c12 border border-ce2e8f0 bg-cf8fafc p-4"
          noValidate
        >
          <p className="text-c16 font-inter-600 text-c0f172a">{chatImportsContent.removeTitle}</p>
          <p className="text-c14 text-c334155">{chatImportsContent.removeWhat(row.counts.added, buyerName)}</p>
          <FormError message={problem ?? remove.error} />
          <TextArea
            id={reasonId}
            label={chatImportsContent.removeReason}
            hint={chatImportsContent.removeReasonHint}
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            maxLength={CHAT_REMOVE_REASON_MAX}
            rows={2}
            placeholder={placeholders.chatRemoveReason}
          />
          <div className="grid grid-cols-1 gap-2 sm:flex">
            <Button type="submit" variant={ButtonVariant.Danger} isLoading={remove.isLoading}>
              {chatImportsContent.removeConfirm}
            </Button>
            <Button type="button" variant={ButtonVariant.Secondary} disabled={remove.isLoading} onClick={() => setOpen(false)}>
              {chatImportsContent.cancel}
            </Button>
          </div>
        </form>
      )}
    </li>
  );
}
