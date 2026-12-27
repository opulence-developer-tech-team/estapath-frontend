import { describe, expect, it } from "vitest";
import { messageContent } from "@/resources/messages";
import { newSendKey, privateNumberIn, smsLink, smsParts, whatsappLink } from "@/utils/message";

// 15 §7: the links hold exactly the words, and what a message may cost.
const bodyOf = (link: string) => decodeURIComponent(link.slice(link.indexOf("=") + 1));

describe("the links", () => {
  const words = [
    "Good day Chidi, this is Ada.\nSecond line & more #1 + 50% = yes? \"quoted\"",
    "₦500,000 for Plot 14",
    "Ẹ káàárọ̀ Ọláṣubọ̀mí, ṣé dáadáa ni?",
    "👍 👩🏽‍💻 👨‍👩‍👧‍👦 é ü",
    `Good day ${"Oluwaseun".repeat(3)}`,
    "https://example.com/?a=1&b=2",
  ];
  it.each(words)("hold the words exactly: %s", (text) => {
    const link = whatsappLink("https://wa.me/2348035550100", text);
    expect(link.startsWith("https://wa.me/2348035550100?text=")).toBe(true);
    expect(bodyOf(link)).toBe(text);
    expect(new URL(link).searchParams.get("text")).toBe(text);
    expect([...new URL(link).searchParams]).toHaveLength(1);
    expect(link).not.toMatch(/[ +#\n]/);
    const sms = smsLink("sms:+2348035550100", text);
    expect(sms.startsWith("sms:+2348035550100?body=")).toBe(true);
    expect(bodyOf(sms)).toBe(text.replace("₦", "NGN "));
  });
});

describe("how many SMS", () => {
  it.each([
    ["a".repeat(160), 1],
    ["a".repeat(161), 2],
    ["a".repeat(306), 2],
    ["a".repeat(307), 3],
    ["€".repeat(80), 1],
    ["€".repeat(81), 2],
    ["ọ".repeat(70), 1],
    ["ọ".repeat(71), 2],
    // The naira sign is sent as NGN, so it costs four characters, not half the length.
    [`₦500,000 ${"a".repeat(148)}`, 1],
  ])("%s → %i", (text, parts) => expect(smsParts(text)).toBe(parts));
});

describe("a bank, card or identity number", () => {
  it.each([
    ["Pay to 0123456789 GTBank", "0123456789"],
    ["Card 5399 8312 3456 7890 please", "5399 8312 3456 7890"],
    ["BVN 22123456789", "22123456789"],
    ["Account 012-345-6789", "012-345-6789"],
  ])("%s", (text, number) => expect(privateNumberIn(text)).toBe(number));

  it.each(["Call me on 0803 555 0100", "Call +2348035550100", "₦1,234,567,890 is due", "on 12 January 2027 at 3:00 pm", "Plot 14, 15 and 16"])("not one: %s", (text) =>
    expect(privateNumberIn(text)).toBeNull()
  );
});

it("a key is a version 4 UUID, also where randomUUID is missing", () => {
  const v4 = /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/;
  expect(newSendKey()).toMatch(v4);
  const real = crypto.randomUUID;
  Object.defineProperty(crypto, "randomUUID", { value: undefined, configurable: true });
  expect(newSendKey()).toMatch(v4);
  Object.defineProperty(crypto, "randomUUID", { value: real, configurable: true });
});

// Quiet hours run from 9 pm to 8 am in the buyer's time, so at 7:55 am the
// note must not say it is late (15 §7.4).
it("the quiet hours note is true in the morning as well as at night", () => {
  const note = messageContent.quiet("8:00 am");
  expect(note).not.toMatch(/\blate\b/i);
  expect(note).toBe("It's outside normal hours for this buyer. You may want to wait until 8:00 am.");
});
