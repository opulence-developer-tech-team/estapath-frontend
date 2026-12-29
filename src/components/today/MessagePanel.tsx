"use client";

import { MouseEvent, useState } from "react";
import { useSelector } from "react-redux";
import Button from "@/components/shared/Button";
import ButtonLink from "@/components/shared/ButtonLink";
import FormError from "@/components/shared/FormError";
import Select from "@/components/shared/Select";
import TextArea from "@/components/shared/TextArea";
import { useSnackbar } from "@/components/shell/SnackbarProvider";
import DraftLine from "@/components/today/DraftLine";
import { useHttp } from "@/hooks/useHttp";
import { useMessageDraft } from "@/hooks/useMessageDraft";
import { openMessages } from "@/lib/openMessages";
import { MESSAGE_MAX, messagesApi } from "@/constants/today";
import { placeholders } from "@/resources/placeholders";
import { messageContent } from "@/resources/messages";
import { CHANNEL_NAMES, PURPOSE_LABELS } from "@/resources/messagesCard";
import { RootState } from "@/store/redux";
import { KeptMessage, MessagePanelProps } from "@/types/today";
import { checkedLately, newSendKey, privateNumberIn, smsLink, smsParts, whatsappLink } from "@/utils/message";
import { ButtonVariant, DraftSource, DraftState, HttpMethod, MessageChannel, MessageLanguage, MessagePurpose } from "@/utils/enum";

// The message, ready to send from the person's own phone (15 §7, §12). The
// links are real links, finished before the tap: phones block a window that
// opens after a wait. The server's last check of the buyer must be under a
// minute old when the link is tapped; the age is worked out at the tap,
// because phones pause timers (correction 3.6).
export default function MessagePanel({ buyer, message, state, onAsk }: MessagePanelProps) {
  const user = useSelector((root: RootState) => root.auth.user);
  const snackbar = useSnackbar();
  const { sendHttpRequest: tell } = useHttp();
  // The person's own words, kept for each kind and language while the row is
  // open, whatever a fresh read brings.
  const [edits, setEdits] = useState<Record<string, string | undefined>>({});
  const [allowed, setAllowed] = useState<string | null>(null);
  const [stale, setStale] = useState(false);

  const slot = `${message.purpose}:${message.language}`;
  const ai = useMessageDraft(buyer.id, message, state.load);
  // What the person had typed when they looked at the AI's words instead.
  const [aside, setAside] = useState<Record<string, string | undefined>>({});
  const usesAi = ai.state === DraftState.Used && ai.draft !== null;
  const base = usesAi ? ai.draft!.text : message.text;
  const words = edits[slot] ?? base;
  const sent = words.trim();
  const edited = sent !== base.trim();
  // Undefined: back to the words the page offers.
  const write = (typed?: string) => setEdits((current) => ({ ...current, [slot]: typed }));
  const showAi = () => {
    setAside((current) => ({ ...current, [slot]: edits[slot] }));
    write();
    ai.use(true);
  };
  const leaveAi = () => {
    ai.touch();
    write(aside[slot]);
    ai.use(false);
  };
  const number = privateNumberIn(words);
  const askNumber = number !== null && allowed !== number;
  const tooLong = sent.length > MESSAGE_MAX;
  const { question } = state.data ?? {};

  // A failed check leaves nothing to rely on; an old one is found at the tap.
  const checked = !state.error && !stale;
  const ready = sent.length > 0 && !tooLong && !askNumber;
  const check = () => {
    setStale(false);
    state.load();
  };

  const opened = (channel: MessageChannel) => {
    if (!user) return;
    const kept: KeptMessage = {
      userId: user.id,
      buyer,
      key: newSendKey(),
      purpose: message.purpose,
      channel,
      openedAt: new Date().toISOString(),
      followUp: message.followUp,
      words: sent,
      source: usesAi ? DraftSource.Ai : DraftSource.Template,
      edited,
      ...(ai.draft && { draftId: ai.draft.id }),
    };
    // On the phone first: the page may be closed the moment the link opens.
    openMessages.keep(kept);
    // From here the words on the page are the ones they sent.
    ai.touch();
    const { key, purpose, source, draftId } = kept;
    const telling = tell({
      requestConfig: { url: `${messagesApi(buyer.id)}/opened`, method: HttpMethod.Post, body: { key, purpose, channel, words: sent, source, edited, draftId } },
      successRes: () => undefined,
      // Marked in the last minute: said at once (15 §7.3).
      errorRes: (response) => {
        if (response.data?.description) snackbar.show({ message: response.data.description });
        return false;
      },
    }).finally(() => openMessages.telling.delete(key));
    openMessages.telling.set(key, telling);
    onAsk(kept);
  };

  const follow = (event: MouseEvent, channel: MessageChannel) => {
    // The words changed under the finger: nobody has read them yet.
    if (ai.justSwapped) return event.preventDefault();
    if (!checkedLately(state.checkedAt)) {
      event.preventDefault();
      setStale(true);
      state.load();
      return;
    }
    // The last message first: one open question per buyer.
    if (question) {
      event.preventDefault();
      onAsk(question);
      return;
    }
    opened(channel);
  };

  const copy = async (channel: MessageChannel) => {
    if (question) return onAsk(question);
    try {
      await navigator.clipboard.writeText(sent);
    } catch {
      snackbar.show({ message: messageContent.notCopied });
      return;
    }
    snackbar.show({ message: messageContent.copied });
    opened(channel);
  };

  // A fresh read may have come since the old one was found at the tap.
  const [seenCheck, setSeenCheck] = useState(state.checkedAt);
  if (seenCheck !== state.checkedAt) {
    setSeenCheck(state.checkedAt);
    setStale(false);
  }

  const { channel, whatsapp, sms } = message;
  const smsFirst = channel === MessageChannel.Sms;
  const copyFirst = !whatsapp || channel === MessageChannel.Messenger || channel === MessageChannel.Instagram;
  const copyAs = copyFirst ? channel : MessageChannel.Copied;
  const link = (which: MessageChannel, main: boolean) => {
    const isSms = which === MessageChannel.Sms;
    return (
      <span className="contents" onClickCapture={(event) => follow(event, which)}>
        <ButtonLink href={isSms ? smsLink(sms!, sent) : whatsappLink(whatsapp!, sent)} external disabled={ai.justSwapped} variant={main ? ButtonVariant.Primary : ButtonVariant.Secondary} className="w-full sm:w-auto">
          {isSms ? messageContent.sendSms : messageContent.sendWhatsApp}
        </ButtonLink>
      </span>
    );
  };
  const copyButton = (main: boolean) => (
    <Button variant={main ? ButtonVariant.Primary : ButtonVariant.Secondary} className="w-full sm:w-auto" disabled={!ready || ai.justSwapped} onClick={() => void copy(copyAs)}>
      {main && channel !== MessageChannel.Copied ? messageContent.copyFor(CHANNEL_NAMES[channel]) : messageContent.copy}
    </Button>
  );

  return (
    <section aria-label={messageContent.title(buyer.name)} className="flex flex-col gap-3">
      <TextArea
        label={messageContent.words}
        placeholder={placeholders.message}
        value={words}
        className="field-sizing-content max-h-80"
        hint={sms && smsFirst ? messageContent.smsParts(smsParts(sent)) : undefined}
        onFocus={ai.touch}
        onSelect={ai.touch}
        onChange={(event) => write(event.target.value)}
      />
      <DraftLine ai={ai} edited={edited} hasOwn={aside[slot] !== undefined} onShow={showAi} onLeave={leaveAi} />
      {message.quietUntil && <p className="text-c14 text-c334155">{messageContent.quiet(message.quietUntil)}</p>}
      {tooLong && <FormError message={messageContent.tooLong(sent.length, MESSAGE_MAX)} />}
      {askNumber && (
        <div role="alert" className="flex flex-col gap-3 rounded-c12 border border-cb42318/30 bg-cfdeceb p-4">
          <p className="text-c14 text-cb42318">{messageContent.numberFound(number)}</p>
          <div className="flex flex-col gap-2 sm:flex-row">
            <Button onClick={() => write(words.replace(number, "").replace(/ {2,}/g, " "))}>{messageContent.removeNumber}</Button>
            <Button variant={ButtonVariant.Secondary} onClick={() => setAllowed(number)}>
              {messageContent.sendAnyway}
            </Button>
          </div>
        </div>
      )}
      {!checked && !copyFirst ? (
        <div className="flex flex-col gap-2">
          <p role="status" className="text-c14 text-c334155">
            {state.isLoading ? messageContent.checking : messageContent.unchecked}
          </p>
          <Button isLoading={state.isLoading} className="w-full sm:w-auto sm:self-start" onClick={check}>
            {messageContent.checkAgain}
          </Button>
        </div>
      ) : (
        <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
          {copyFirst && copyButton(true)}
          {ready && whatsapp && !copyFirst && (smsFirst ? link(MessageChannel.Sms, true) : link(MessageChannel.WhatsApp, true))}
          {ready && whatsapp && (smsFirst || copyFirst) && link(MessageChannel.WhatsApp, false)}
          {ready && sms && !smsFirst && link(MessageChannel.Sms, false)}
          {!copyFirst && copyButton(false)}
        </div>
      )}
      {/* Below the main button: most messages go as they are. One above the
          other on a phone, where half the width cuts "Instalment overdue". */}
      <div className="grid gap-3 sm:grid-cols-2">
        {message.kinds.length > 1 && (
          <Select
            label={messageContent.kind}
            value={message.purpose}
            options={message.kinds.map((kind) => ({ value: kind, label: PURPOSE_LABELS[kind] }))}
            onChange={(event) => state.load({ purpose: event.target.value as MessagePurpose })}
          />
        )}
        {message.languages.length > 1 && (
          <Select
            label={messageContent.language}
            value={message.language}
            options={message.languages.map(({ code, label }) => ({ value: code, label }))}
            onChange={(event) => state.load({ language: event.target.value as MessageLanguage })}
          />
        )}
      </div>
    </section>
  );
}
