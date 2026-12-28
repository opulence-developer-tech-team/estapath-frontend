import { FollowUpInput, KeptMessage } from "@/types/today";
import { CHECK_MAX_AGE_MS } from "@/constants/today";
import { DayPurpose, MessageAnswer, MessagePurpose, PaperPurpose } from "@/utils/enum";

// What goes into the links to WhatsApp and SMS (15 §7).

// SMS counts "₦" as a character that halves the length of every part.
export const smsWords = (words: string) => words.replaceAll("₦", "NGN ");

export const whatsappLink = (to: string, words: string) => `${to}?text=${encodeURIComponent(words)}`;
export const smsLink = (to: string, words: string) => `${to}?body=${encodeURIComponent(smsWords(words))}`;

// The GSM 7-bit alphabet; the second set takes two places each.
const GSM = new Set("@£$¥èéùìòÇ\nØø\rÅåΔ_ΦΓΛΩΠΨΣΘΞÆæßÉ !\"#¤%&'()*+,-./0123456789:;<=>?¡ABCDEFGHIJKLMNOPQRSTUVWXYZÄÖÑÜ§¿abcdefghijklmnopqrstuvwxyzäöñüà");
const GSM_DOUBLE = new Set("^{}\\[~]|€");

/** How many SMS the words take: 160 characters each, or 70 with any other letter. */
export const smsParts = (words: string): number => {
  const text = [...smsWords(words)];
  const gsm = text.every((char) => GSM.has(char) || GSM_DOUBLE.has(char));
  const length = gsm ? text.reduce((sum, char) => sum + (GSM_DOUBLE.has(char) ? 2 : 1), 0) : smsWords(words).length;
  const [one, more] = gsm ? [160, 153] : [70, 67];
  return length <= one ? 1 : Math.ceil(length / more);
};

const LONG_NUMBER = /(?<![\d+,.₦])\d(?:[ .-]?\d){9,18}(?![\d,])/g;
const LOCAL_PHONE = /^0[789]\d{9}$/;

/** A number that looks like a bank account, card, BVN or NIN; never a phone number. */
export const privateNumberIn = (words: string): string | null => {
  for (const [found] of words.matchAll(LONG_NUMBER)) if (!LOCAL_PHONE.test(found.replace(/\D/g, ""))) return found;
  return null;
};

/** A UUID; crypto.randomUUID is missing on a plain http address. */
export const newSendKey = () => {
  if (typeof crypto.randomUUID === "function") return crypto.randomUUID();
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
};

/** The answer to "Did you send it?", with the phone's copy for when the server never heard of it. */
export const answerBody = (key: string, answer: MessageAnswer, followUp?: FollowUpInput, kept?: KeptMessage) => ({
  key,
  answer,
  ...(answer === MessageAnswer.Sent && { followUp }),
  ...(kept && { message: { purpose: kept.purpose, channel: kept.channel, words: kept.words, source: kept.source, edited: kept.edited, ...(kept.draftId && { draftId: kept.draftId }), ...(kept.issuedReceiptId && { issuedReceiptId: kept.issuedReceiptId }), ...(kept.statementId && { statementId: kept.statementId }), ...(kept.inspectionDayId && { inspectionDayId: kept.inspectionDayId, dayVersion: kept.dayVersion }), ...(kept.buyerAsked && { buyerAsked: true }), openedAt: kept.openedAt } }),
});

/** A message that carries a paper of ours, or is about a group day: no follow-up is asked with it. */
export const leavesFollowUp = (purpose: MessagePurpose | PaperPurpose | DayPurpose) => ([...Object.values(PaperPurpose), ...Object.values(DayPurpose)] as string[]).includes(purpose);

/** Asked at the tap, from the clock: phones pause timers (correction 3.6). */
export const checkedLately = (checkedAt: number) => Date.now() - checkedAt <= CHECK_MAX_AGE_MS;
