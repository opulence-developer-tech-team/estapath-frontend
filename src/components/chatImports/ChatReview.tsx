"use client";

import { useState } from "react";
import Link from "@/components/shared/PageLink";
import { useSelector } from "react-redux";
import Button from "@/components/shared/Button";
import ButtonLink from "@/components/shared/ButtonLink";
import FormError from "@/components/shared/FormError";
import Icon from "@/components/shared/Icon";
import Input from "@/components/shared/Input";
import PageHeader from "@/components/shared/PageHeader";
import Select from "@/components/shared/Select";
import TextArea from "@/components/shared/TextArea";
import { useHttp } from "@/hooks/useHttp";
import { buyerPage } from "@/constants/buyer";
import { CHAT_QUOTES_SHOWN, CHAT_SUMMARY_MAX, chatImportActionApi, chatSuggestionApi, importedMessagesPage } from "@/constants/chatImport";
import { recordPaymentPage } from "@/constants/payment";
import { CHANNEL_LABELS, LOST_REASON_LABELS, STAGE_LABELS } from "@/resources/buyers";
import { chatImportsContent, DETAIL_LABELS, FLAG_TITLES, LANGUAGE_LABELS } from "@/resources/chatImports";
import { placeholders } from "@/resources/placeholders";
import { UNIT_TYPE_LABELS } from "@/resources/units";
import { chatCardContent } from "@/resources/chatImportsCard";
import { RootState } from "@/store/redux";
import { ChatImportAnswer, ChatQuote, ChatSuggestion, PublicChatImport } from "@/types/chatImport";
import { formatCalendarDate, formatDateInZone, formatInZone, fromZonedInput } from "@/utils/format";
import { formatMoney } from "@/utils/money";
import {
  AiSuggestionStatus,
  BuyerStage,
  ButtonVariant,
  ChatDetailField,
  ChatFlagSource,
  ChatFlagType,
  ChatImportStatus,
  ChatReadProblem,
  ChatSenderRole,
  ChatSuggestionKind,
  HttpMethod,
  IconName,
  LostReason,
  PreferredChannel,
  UnitType,
} from "@/utils/enum";

// 13 §10 step 4: what Estapath AI found in the chat, one card each. Nothing
// changes until a person accepts; each card shows the message it came from.
// A stop request comes first, in the warning style (never violet, so it
// isn't mistaken for a suggestion). Decided cards fold to one line.

// The stages a chat may move a buyer to, forward from where they are (13 §6.2).
const CHAT_STAGES = [BuyerStage.Contacted, BuyerStage.Qualified, BuyerStage.Negotiation];
const forwardStages = (from: BuyerStage) => {
  if (from === BuyerStage.Lost) return CHAT_STAGES;
  const order = [BuyerStage.Enquiry, BuyerStage.Contacted, BuyerStage.Qualified, BuyerStage.InspectionScheduled, BuyerStage.InspectionCompleted, BuyerStage.Negotiation];
  const at = order.indexOf(from);
  if (at < 0) return [];
  return [...CHAT_STAGES.filter((stage) => order.indexOf(stage) > at), BuyerStage.Lost];
};
// Fields a person may change before accepting (the API takes the same).
const EDITABLE_FIELDS = [ChatDetailField.City, ChatDetailField.InterestNotes, ChatDetailField.Channel, ChatDetailField.Language];

type Decide = (card: ChatSuggestion, decision: "accept" | "reject", body?: Record<string, unknown>) => Promise<boolean>;

export default function ChatReview({ chatImport, buyerId, onAnswer, onRefresh }: { chatImport: PublicChatImport; buyerId: string; onAnswer: (answer: ChatImportAnswer) => void; onRefresh: () => void }) {
  const organization = useSelector((state: RootState) => state.auth.organization);
  const zone = organization?.timezone;
  const locale = organization?.locale;
  const decision = useHttp();
  const finish = useHttp();
  const again = useHttp();
  const day = (value?: string) => (value ? formatDateInZone(value, zone, locale) : "");
  const cards = (chatImport.suggestions ?? []).filter((card) => card.status !== AiSuggestionStatus.Expired || card.decidedAt);
  const reviewed = Boolean(chatImport.reviewedAt);

  const decide: Decide = (card, choice, body = {}) => {
    const outcome = { ok: false };
    return decision
      .sendHttpRequest({
        requestConfig: { url: chatSuggestionApi(chatImport.id, card.id, choice), method: HttpMethod.Post, body },
        successRes: (res) => {
          outcome.ok = true;
          onAnswer(res.data.data as ChatImportAnswer);
        },
        // Someone else decided, or the buyer changed: show the card as it is now.
        errorRes: (res) => {
          if (res.status === 409) onRefresh();
        },
      })
      .then(() => outcome.ok);
  };

  const done = () =>
    void finish.sendHttpRequest({
      requestConfig: { url: chatImportActionApi(chatImport.id, "done"), method: HttpMethod.Post },
      successRes: (res) => onAnswer(res.data.data as ChatImportAnswer),
    });
  const readAgain = () =>
    void again.sendHttpRequest({
      requestConfig: { url: chatImportActionApi(chatImport.id, "read-again"), method: HttpMethod.Post },
      successRes: (res) => onAnswer(res.data.data as ChatImportAnswer),
    });

  const read = chatImport.read;
  const canReadAgain = chatImport.readProblem === ChatReadProblem.Unavailable || chatImport.readProblem === ChatReadProblem.Unusable;
  const counted = (status: AiSuggestionStatus[], flags: boolean) => cards.filter((card) => status.includes(card.status) && (card.kind === ChatSuggestionKind.ChatFlag) === flags).length;
  const pending = cards.filter((card) => card.status === AiSuggestionStatus.Pending).length;

  return (
    <>
      <PageHeader title={reviewed ? chatImportsContent.doneTitle : chatImportsContent.reviewTitle} description={reviewed ? undefined : chatImportsContent.reviewDescription} />
      <div className="flex max-w-2xl flex-col gap-4">
        {reviewed && (
          <section aria-label={chatImportsContent.doneTitle} className="flex flex-col gap-3 rounded-c12 border border-ce2e8f0 bg-cffffff p-4 shadow-card sm:p-6">
            <p className="text-c16 font-inter-600 text-c0f172a">
              {chatImportsContent.doneLine(counted([AiSuggestionStatus.Accepted, AiSuggestionStatus.Edited], false), cards.filter((card) => card.status === AiSuggestionStatus.Rejected).length, counted([AiSuggestionStatus.Accepted], true))}
            </p>
            {pending > 0 && <p className="text-c14 text-c334155">{chatImportsContent.doneLater(pending)}</p>}
            <div className="grid grid-cols-1 gap-2 sm:flex">
              <ButtonLink href={buyerPage(buyerId)}>{chatImportsContent.backToBuyer}</ButtonLink>
              <ButtonLink href={importedMessagesPage(buyerId)} variant={ButtonVariant.Secondary}>
                {chatCardContent.viewMessages}
              </ButtonLink>
            </div>
          </section>
        )}

        <section aria-label={chatImportsContent.aiLabel} className="flex flex-col gap-2 rounded-c12 border border-c5b21b6/30 bg-cf5f3ff p-4">
          <p className="inline-flex items-center gap-1.5 text-c14 font-inter-600 text-c5b21b6">
            <Icon name={IconName.Sparkle} className="size-4" />
            {chatImportsContent.aiLabel}
          </p>
          <p className="text-c14 text-c334155">{chatImportsContent.savedLine(chatImport.counts.added, chatImport.counts.alreadySaved)}</p>
          {chatImport.counts.others > 0 && <p className="text-c14 text-c334155">{chatImportsContent.othersLeftOut(chatImport.counts.others)}</p>}
          {!reviewed && (
            <Link href={importedMessagesPage(buyerId)} className="inline-flex min-h-12 items-center self-start text-c14 font-inter-600 text-c1a5c48 underline underline-offset-4">
              {chatCardContent.viewMessages}
            </Link>
          )}
          {read && read.messages > 0 && read.fromAt && read.toAt && (
            <p className="text-c14 text-c0f172a">{read.messages === read.of ? chatImportsContent.readAll(read.of, day(read.fromAt), day(read.toAt)) : chatImportsContent.readPart(read.messages, read.of, day(read.fromAt), day(read.toAt))}</p>
          )}
          {chatImport.notice && (
            <p role="status" className="text-c14 font-inter-600 text-c0f172a">
              {chatImport.notice}
            </p>
          )}
          {canReadAgain && (
            <div>
              <Button onClick={readAgain} isLoading={again.isLoading} className="bg-c5b21b6 hover:bg-c5b21b6/90">
                {chatImportsContent.readAgain}
              </Button>
            </div>
          )}
          <FormError message={again.error} />
          {chatImport.suggestionsLeftOut > 0 && <p className="text-c14 text-c334155">{chatImportsContent.leftOut(chatImport.suggestionsLeftOut)}</p>}
          {chatImport.summaryLeftOut && <p className="text-c14 text-c334155">{chatImportsContent.summaryLeftOut}</p>}
          {chatImport.figuresLeftOut > 0 && <p className="text-c14 text-c334155">{chatImportsContent.figuresLeftOut(chatImport.figuresLeftOut)}</p>}
          {!cards.length && !chatImport.readProblem && <p className="text-c14 text-c334155">{chatImportsContent.noSuggestions}</p>}
        </section>

        <FormError message={decision.error} />
        {cards.length > 0 && (
          <ul aria-label={chatImportsContent.reviewTitle} className="flex flex-col gap-3">
            {cards.map((card) => (
              <ChatCard key={card.id} card={card} buyerId={buyerId} decide={decide} busy={decision.isLoading} />
            ))}
          </ul>
        )}

        {!reviewed && (
          <div className="grid grid-cols-1 gap-2 sm:flex">
            <Button onClick={done} isLoading={finish.isLoading}>
              {chatImportsContent.done}
            </Button>
          </div>
        )}
        <FormError message={finish.error} />
      </div>
    </>
  );
}

function ChatCard({ card, buyerId, decide, busy }: { card: ChatSuggestion; buyerId: string; decide: Decide; busy: boolean }) {
  const user = useSelector((state: RootState) => state.auth.user);
  const organization = useSelector((state: RootState) => state.auth.organization);
  const zone = organization?.timezone ?? "Africa/Lagos";
  const [editing, setEditing] = useState(false);
  const title = cardTitle(card);
  const stop = card.kind === ChatSuggestionKind.ChatFlag && card.proposal.flagType === ChatFlagType.StopContact;

  if (card.status !== AiSuggestionStatus.Pending) {
    const who = card.decidedBy?.id === user?.id ? chatImportsContent.you : (card.decidedBy?.name ?? chatCardContent.someone);
    return (
      <li className="flex min-h-12 flex-wrap items-center gap-x-2 rounded-c12 border border-ce2e8f0 bg-cf8fafc px-4 py-3 text-c14 text-c334155">
        <span className="font-inter-600 text-c0f172a">{title}</span>
        <span>· {chatImportsContent.decided(card.status, who)}</span>
      </li>
    );
  }

  const shell = stop ? "border-cf3d58a bg-cfff6df" : "border-c5b21b6/30 bg-cffffff";
  return (
    <li className={`flex flex-col gap-3 rounded-c12 border p-4 ${shell}`}>
      {stop ? (
        <p className="inline-flex items-center gap-1.5 text-c14 font-inter-700 text-c7a4a04">
          <Icon name={IconName.Alert} className="size-4" />
          {title}
        </p>
      ) : (
        <p className="flex flex-wrap items-center gap-x-2 text-c12 font-inter-600 text-c5b21b6">
          <span className="inline-flex items-center gap-1.5">
            <Icon name={IconName.Sparkle} className="size-4" />
            {chatImportsContent.aiLabel}
          </span>
          {card.confidence !== undefined && <span className="font-inter-500 text-c334155">· {chatImportsContent.confidence(card.confidence)}</span>}
        </p>
      )}
      {!stop && <h3 className="text-c16 font-inter-700 wrap-break-word text-c0f172a">{title}</h3>}
      {editing ? <CardEditor card={card} zone={zone} decide={decide} busy={busy} onCancel={() => setEditing(false)} /> : <CardBody card={card} buyerId={buyerId} />}
      {card.quotes.length > 0 && <Quotes quotes={card.quotes} />}
      {!editing && <CardActions card={card} decide={decide} busy={busy} onEdit={() => setEditing(true)} />}
    </li>
  );
}

const cardTitle = (card: ChatSuggestion) => {
  const proposal = card.proposal;
  switch (card.kind) {
    case ChatSuggestionKind.ChatSummary:
      return chatImportsContent.summaryTitle;
    case ChatSuggestionKind.StageChange:
      return chatImportsContent.stageTitle(STAGE_LABELS[proposal.stage!] ?? "");
    case ChatSuggestionKind.NextAction:
      return chatImportsContent.nextTitle;
    case ChatSuggestionKind.BuyerFieldUpdate:
      return DETAIL_LABELS[proposal.field!] ?? "";
    default:
      return FLAG_TITLES[proposal.flagType!] ?? "";
  }
};

function CardBody({ card, buyerId }: { card: ChatSuggestion; buyerId: string }) {
  const organization = useSelector((state: RootState) => state.auth.organization);
  const zone = organization?.timezone;
  const locale = organization?.locale;
  const currency = organization?.currency ?? "NGN";
  const proposal = card.proposal;
  const pair = (current: string | null, next: string) => (
    // Two columns only when there is a "Current" one (closing correction 2.3).
    <dl className={`grid grid-cols-1 gap-1 text-c14 ${current !== null ? "sm:grid-cols-2" : ""}`}>
      {current !== null && (
        <div className="flex flex-col">
          <dt className="font-inter-600 text-c5b6b80">{chatImportsContent.current}</dt>
          <dd className="wrap-break-word text-c334155">{current || chatImportsContent.empty}</dd>
        </div>
      )}
      <div className="flex flex-col">
        <dt className="font-inter-600 text-c5b6b80">{chatImportsContent.newValue}</dt>
        <dd className="wrap-break-word text-c16 text-c0f172a">{next}</dd>
      </div>
    </dl>
  );

  switch (card.kind) {
    case ChatSuggestionKind.ChatSummary:
      return pair(typeof card.before === "string" ? card.before : null, proposal.text ?? "");
    case ChatSuggestionKind.StageChange:
      return (
        <div className="flex flex-col gap-1 text-c14 text-c334155">
          <p>{chatImportsContent.stageFrom(STAGE_LABELS[card.before as BuyerStage] ?? "")}</p>
          {proposal.lostReason && <p>{`${chatImportsContent.lostReason}: ${LOST_REASON_LABELS[proposal.lostReason]}`}</p>}
          {card.why && <p>{card.why}</p>}
        </div>
      );
    case ChatSuggestionKind.NextAction: {
      const before = card.before as { nextAction: string | null; nextActionAt: string | null } | undefined;
      const when = proposal.nextDay ? chatImportsContent.nextWhen(formatCalendarDate(proposal.nextDay, locale)) : chatImportsContent.pickDate;
      return (
        <>
          {pair(before ? `${before.nextAction ?? ""}${before.nextActionAt ? ` (${formatInZone(before.nextActionAt, zone, locale)})` : ""}` : null, proposal.nextAction ?? "")}
          <p className="text-c14 text-c334155">{when}</p>
        </>
      );
    }
    case ChatSuggestionKind.BuyerFieldUpdate:
      // A Current value that held a removed import's words comes as "Left out: …" (final fix 1.2).
      return pair(card.beforeRemoved ? String(card.before) : fieldText(proposal.field!, card.before, currency, locale), fieldText(proposal.field!, proposal.value, currency, locale, proposal.display));
    default: {
      const flag = proposal.flagType!;
      if (flag === ChatFlagType.PaymentClaim) {
        return (
          <div className="flex flex-col gap-2">
            <p className="text-c14 text-c0f172a">{proposal.claimMinor ? chatImportsContent.claim(formatMoney(proposal.claimMinor, currency, locale)) : chatImportsContent.claimNoFigure}</p>
            <Link href={recordPaymentPage({ buyerId })} className="inline-flex min-h-12 items-center text-c14 font-inter-600 text-c1a5c48 underline underline-offset-4">
              {chatImportsContent.recordPayment}
            </Link>
          </div>
        );
      }
      if (flag === ChatFlagType.StopContact) return <p className="text-c14 text-c7a4a04">{chatImportsContent.stopWarning}</p>;
      if (flag === ChatFlagType.TeamPromise) return <p className="text-c14 text-c334155">{chatImportsContent.teamPromise}</p>;
      if (flag === ChatFlagType.DiscountRequest || flag === ChatFlagType.PriceTalk) return <p className="text-c14 text-c334155">{chatImportsContent.saidInChat}</p>;
      return null;
    }
  }
}

// A buyer detail as words: the current value (null when there is none to show).
const fieldText = (field: ChatDetailField, value: unknown, currency: string, locale?: string, display?: string): string => {
  if (value === null || value === undefined) return "";
  switch (field) {
    case ChatDetailField.Country: {
      const code = (value as { countryCode?: string }).countryCode ?? "";
      return display ?? (code ? (new Intl.DisplayNames(["en"], { type: "region" }).of(code) ?? code) : "");
    }
    case ChatDetailField.Language:
      return LANGUAGE_LABELS[String(value)] ?? String(value);
    case ChatDetailField.UnitType:
      return (value as UnitType[]).map((type) => UNIT_TYPE_LABELS[type] ?? type).join(", ");
    case ChatDetailField.Estate:
      return display ?? (value as string[]).length.toLocaleString("en");
    case ChatDetailField.Channel:
      return CHANNEL_LABELS[value as PreferredChannel] ?? String(value);
    case ChatDetailField.Budget: {
      const budget = value as { budgetMinMinor: number | null; budgetMaxMinor: number | null };
      const money = (minor: number | null) => (minor === null ? "" : formatMoney(minor, currency, locale));
      if (budget.budgetMinMinor === null && budget.budgetMaxMinor === null) return "";
      if (budget.budgetMinMinor === budget.budgetMaxMinor) return money(budget.budgetMinMinor);
      return [money(budget.budgetMinMinor), money(budget.budgetMaxMinor)].filter(Boolean).join(" – ");
    }
    default:
      return display ?? String(value);
  }
};

function Quotes({ quotes }: { quotes: ChatQuote[] }) {
  const organization = useSelector((state: RootState) => state.auth.organization);
  const [all, setAll] = useState(false);
  const shown = all ? quotes : quotes.slice(0, CHAT_QUOTES_SHOWN);
  const hidden = quotes.length - shown.length;
  return (
    <div className="flex flex-col gap-2">
      <ul className="flex flex-col gap-2">
        {shown.map((quote) => (
          <li key={`${quote.eventId}-${quote.source}`} className="border-l-4 border-ce2e8f0 pl-3">
            {quote.removed ? <p className="text-c14 text-c5b6b80">{quote.text}</p> : <p className="text-c14 italic wrap-break-word text-c0f172a">“{quote.text}”</p>}
            <p className="text-c12 text-c5b6b80">
              {chatImportsContent.quoteBy(quote.senderRole === ChatSenderRole.Buyer ? chatImportsContent.buyerWord : quote.senderLabel, formatInZone(quote.at, organization?.timezone, organization?.locale))}
              {quote.source === ChatFlagSource.WordCheck && ` · ${chatImportsContent.wordCheck}`}
            </p>
          </li>
        ))}
      </ul>
      {hidden > 0 && (
        <button type="button" onClick={() => setAll(true)} className="inline-flex min-h-12 items-center self-start text-c14 font-inter-600 text-c1a5c48 underline underline-offset-4">
          {`${chatImportsContent.moreQuotes(hidden)} · ${chatImportsContent.showAllQuotes}`}
        </button>
      )}
    </div>
  );
}

function CardActions({ card, decide, busy, onEdit }: { card: ChatSuggestion; decide: Decide; busy: boolean; onEdit: () => void }) {
  if (card.kind === ChatSuggestionKind.ChatFlag) {
    if (card.proposal.flagType === ChatFlagType.StopContact) {
      return (
        <div className="grid grid-cols-1 gap-2 sm:flex">
          <Button disabled={busy} onClick={() => void decide(card, "accept")}>
            {chatImportsContent.markOptedOut}
          </Button>
          <Button variant={ButtonVariant.Secondary} disabled={busy} onClick={() => void decide(card, "reject")}>
            {chatImportsContent.didntMeanIt}
          </Button>
        </div>
      );
    }
    return (
      <div className="grid grid-cols-1 gap-2 sm:flex">
        <Button variant={ButtonVariant.Secondary} disabled={busy} onClick={() => void decide(card, "accept")}>
          {chatImportsContent.gotIt}
        </Button>
      </div>
    );
  }
  const editable = card.kind !== ChatSuggestionKind.BuyerFieldUpdate || EDITABLE_FIELDS.includes(card.proposal.field!);
  return (
    <div className={`grid gap-2 sm:flex ${editable ? "grid-cols-3" : "grid-cols-2"}`}>
      <Button disabled={busy} onClick={() => void decide(card, "accept")} className="bg-c5b21b6 hover:bg-c5b21b6/90">
        {chatImportsContent.accept}
      </Button>
      {editable && (
        <Button variant={ButtonVariant.Secondary} disabled={busy} onClick={onEdit}>
          {chatImportsContent.edit}
        </Button>
      )}
      <Button variant={ButtonVariant.Danger} disabled={busy} onClick={() => void decide(card, "reject")}>
        {chatImportsContent.reject}
      </Button>
    </div>
  );
}

function CardEditor({ card, zone, decide, busy, onCancel }: { card: ChatSuggestion; zone: string; decide: Decide; busy: boolean; onCancel: () => void }) {
  const proposal = card.proposal;
  const [text, setText] = useState(proposal.text ?? "");
  const [stage, setStage] = useState<BuyerStage>(proposal.stage ?? BuyerStage.Contacted);
  const [lostReason, setLostReason] = useState<LostReason | "">(proposal.lostReason ?? "");
  const [lostNote, setLostNote] = useState("");
  const [nextAction, setNextAction] = useState(proposal.nextAction ?? "");
  const [nextAt, setNextAt] = useState(proposal.nextDay ? `${proposal.nextDay}T09:00` : "");
  const [value, setValue] = useState(typeof proposal.value === "string" ? proposal.value : "");
  const [problem, setProblem] = useState<string | null>(null);

  const save = async () => {
    setProblem(null);
    let body: Record<string, unknown> = {};
    if (card.kind === ChatSuggestionKind.ChatSummary) body = { text: text.trim() };
    if (card.kind === ChatSuggestionKind.StageChange) {
      if (stage === BuyerStage.Lost && !lostReason) return setProblem(chatImportsContent.lostReason);
      body = { stage, ...(stage === BuyerStage.Lost && { lostReason, ...(lostNote.trim() && { lostNote: lostNote.trim() }) }) };
    }
    if (card.kind === ChatSuggestionKind.NextAction) {
      const at = nextAt ? fromZonedInput(nextAt, zone) : null;
      body = { nextAction: nextAction.trim(), nextActionAt: at };
    }
    if (card.kind === ChatSuggestionKind.BuyerFieldUpdate) body = { value: typeof value === "string" ? value.trim() : value };
    if (await decide(card, "accept", body)) onCancel();
  };

  const field = proposal.field;
  return (
    <form
      aria-label={chatImportsContent.edit}
      className="flex flex-col gap-3"
      onSubmit={(event) => {
        event.preventDefault();
        void save();
      }}
      noValidate
    >
      <FormError message={problem} />
      {card.kind === ChatSuggestionKind.ChatSummary && <TextArea label={chatImportsContent.summaryTitle} placeholder={placeholders.chatSummary} value={text} maxLength={CHAT_SUMMARY_MAX} onChange={(event) => setText(event.target.value)} />}
      {card.kind === ChatSuggestionKind.StageChange && (
        <>
          <Select label={chatImportsContent.stageLabel} value={stage} onChange={(event) => setStage(event.target.value as BuyerStage)} options={forwardStages(card.before as BuyerStage).map((option) => ({ value: option, label: STAGE_LABELS[option] }))} />
          {stage === BuyerStage.Lost && (
            <>
              <Select
                label={chatImportsContent.lostReason}
                value={lostReason}
                onChange={(event) => setLostReason(event.target.value as LostReason)}
                options={[{ value: "", label: "" }, ...Object.values(LostReason).map((reason) => ({ value: reason, label: LOST_REASON_LABELS[reason] }))]}
              />
              <Input label={chatImportsContent.lostNote} placeholder={placeholders.chatLostNote} value={lostNote} maxLength={500} onChange={(event) => setLostNote(event.target.value)} />
            </>
          )}
        </>
      )}
      {card.kind === ChatSuggestionKind.NextAction && (
        <>
          <Input label={chatImportsContent.nextText} placeholder={placeholders.chatNextAction} value={nextAction} maxLength={280} onChange={(event) => setNextAction(event.target.value)} />
          <Input label={chatImportsContent.nextAt} type="datetime-local" value={nextAt} onChange={(event) => setNextAt(event.target.value)} />
        </>
      )}
      {card.kind === ChatSuggestionKind.BuyerFieldUpdate && (field === ChatDetailField.City || field === ChatDetailField.InterestNotes) && (
        <Input label={DETAIL_LABELS[field]} placeholder={field === ChatDetailField.City ? placeholders.chatCity : placeholders.chatInterest} value={value} maxLength={field === ChatDetailField.City ? 80 : 500} onChange={(event) => setValue(event.target.value)} />
      )}
      {card.kind === ChatSuggestionKind.BuyerFieldUpdate && field === ChatDetailField.Channel && (
        <Select label={DETAIL_LABELS[field]} value={value} onChange={(event) => setValue(event.target.value)} options={Object.values(PreferredChannel).map((channel) => ({ value: channel, label: CHANNEL_LABELS[channel] }))} />
      )}
      {card.kind === ChatSuggestionKind.BuyerFieldUpdate && field === ChatDetailField.Language && (
        <Select label={DETAIL_LABELS[field]} value={value} onChange={(event) => setValue(event.target.value)} options={Object.entries(LANGUAGE_LABELS).map(([code, label]) => ({ value: code, label }))} />
      )}
      <div className="grid grid-cols-3 gap-2 sm:flex">
        <Button type="submit" disabled={busy} className="col-span-2 bg-c5b21b6 hover:bg-c5b21b6/90">
          {chatImportsContent.saveAndAccept}
        </Button>
        <Button type="button" variant={ButtonVariant.Secondary} onClick={onCancel}>
          {chatImportsContent.cancel2}
        </Button>
      </div>
    </form>
  );
}

// The review shows once the AI read (or tried to read) the chat; an import
// with nothing new has no review.
export const reviewable = (chatImport: PublicChatImport) =>
  chatImport.status === ChatImportStatus.ReadyForReview || (chatImport.status === ChatImportStatus.Reviewed && Boolean(chatImport.read || chatImport.suggestions?.length));
