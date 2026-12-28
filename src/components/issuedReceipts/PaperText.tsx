"use client";

import { MouseEvent, useState } from "react";
import Button from "@/components/shared/Button";
import ButtonLink from "@/components/shared/ButtonLink";
import Select from "@/components/shared/Select";
import { useSnackbar } from "@/components/shell/SnackbarProvider";
import { usePaperSend } from "@/hooks/usePaperSend";
import { issuedReceiptsContent } from "@/resources/issuedReceipts";
import { messageContent } from "@/resources/messages";
import { PaperSendProps } from "@/types/issuedReceipt";
import { smsLink, smsParts, whatsappLink } from "@/utils/message";
import { ButtonVariant, MessageChannel, MessageLanguage } from "@/utils/enum";

// A receipt or statement in words, or that a receipt is no longer valid, sent from the person's
// own phone. The words are the server's and can't be changed here: they are
// a buyer's figures.
export default function PaperText({ paper, message, isFresh, onAsk, buyerAsked, onSent }: PaperSendProps & { buyerAsked: boolean; onSent?: () => void }) {
  const [language, setLanguage] = useState(message.texts[0]?.code);
  const snackbar = useSnackbar();
  const { askedLast, keep, opened } = usePaperSend({ paper, message, onAsk });
  const words = message.texts.find(({ code }) => code === language)?.text;
  if (!words) return null;
  const isOff = message.optedOut && !buyerAsked;

  const went = (channel: MessageChannel) => {
    const kept = keep(channel, words, buyerAsked);
    if (kept) opened(kept);
    onSent?.();
  };
  const follow = (event: MouseEvent, channel: MessageChannel) => {
    if (isOff) return event.preventDefault();
    if (!isFresh() || askedLast()) return event.preventDefault();
    went(channel);
  };
  const copy = async () => {
    if (!isFresh() || askedLast()) return;
    try {
      await navigator.clipboard.writeText(words);
    } catch {
      return snackbar.show({ message: messageContent.notCopied });
    }
    snackbar.show({ message: messageContent.copied });
    went(MessageChannel.Copied);
  };
  const link = (channel: MessageChannel, href: string, label: string, variant: ButtonVariant) => (
    <span className="contents" onClickCapture={(event) => follow(event, channel)}>
      <ButtonLink href={href} external disabled={isOff} variant={variant} className="w-full sm:w-auto">
        {label}
      </ButtonLink>
    </span>
  );

  return (
    <div className="flex flex-col gap-3">
      <p aria-label={issuedReceiptsContent.textLabel} role="note" className="rounded-c12 bg-cf1f5f9 p-4 text-c14 tabular-nums whitespace-pre-line wrap-break-word text-c0f172a">
        {words}
      </p>
      {message.sms && <p className="text-c14 text-c5b6b80">{messageContent.smsParts(smsParts(words))}</p>}
      <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
        {message.whatsapp && link(MessageChannel.WhatsApp, whatsappLink(message.whatsapp, words), messageContent.sendWhatsApp, ButtonVariant.Primary)}
        {message.sms && link(MessageChannel.Sms, smsLink(message.sms, words), messageContent.sendSms, ButtonVariant.Secondary)}
        <Button variant={ButtonVariant.Secondary} className="w-full sm:w-auto" disabled={isOff} onClick={() => void copy()}>
          {messageContent.copy}
        </Button>
      </div>
      {message.texts.length > 1 && (
        <Select label={issuedReceiptsContent.language} value={language} options={message.texts.map(({ code, label }) => ({ value: code, label }))} onChange={(event) => setLanguage(event.target.value as MessageLanguage)} />
      )}
    </div>
  );
}
