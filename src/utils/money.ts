// Money is whole minor units (kobo, cents) with a currency code. These turn
// it into text and back, without floating-point arithmetic on amounts.

// Digits after the decimal point for a currency (NGN 2, JPY 0).
export const currencyExponent = (currency: string) =>
  new Intl.NumberFormat("en", { style: "currency", currency }).resolvedOptions().maximumFractionDigits ?? 2;

// "₦15,000,000" for 1_500_000_000 NGN; minor digits only when not zero.
export const formatMoney = (minor: number, currency: string, locale?: string) => {
  const exponent = currencyExponent(currency);
  const whole = minor % 10 ** exponent === 0;
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency,
    minimumFractionDigits: whole ? 0 : exponent,
    maximumFractionDigits: exponent,
  }).format(minor / 10 ** exponent);
};

// "15,000,000.50" → 1_500_000_050. Null when it isn't an amount in the
// currency (letters, too many decimals, negative).
export const toMinorUnits = (text: string, currency: string): number | null => {
  const exponent = currencyExponent(currency);
  const cleaned = text.replace(/[\s,]/g, "");
  const match = /^(\d+)(?:\.(\d*))?$/.exec(cleaned);
  if (!match) return null;
  const [, whole, fraction = ""] = match;
  if (fraction.length > exponent) return null;
  const minor = Number(whole + fraction.padEnd(exponent, "0"));
  return Number.isSafeInteger(minor) ? minor : null;
};

// 1_500_000_000 NGN → "15000000" (or "15000000.50"): a price field's value.
export const fromMinorUnits = (minor: number, currency: string) => {
  const exponent = currencyExponent(currency);
  if (exponent === 0) return String(minor);
  const text = String(minor).padStart(exponent + 1, "0");
  const whole = text.slice(0, -exponent);
  const fraction = text.slice(-exponent).replace(/0+$/, "");
  return fraction ? `${whole}.${fraction}` : whole;
};

// Percentages are whole basis points: "30" → 3000, "12.5" → 1250 (at most
// two decimals, at most 100%). Null when it isn't one.
export const toBasisPoints = (text: string): number | null => {
  const match = /^(\d+)(?:\.(\d{0,2}))?$/.exec(text.replace(/[\s%]/g, ""));
  if (!match) return null;
  const points = Number(match[1] + (match[2] ?? "").padEnd(2, "0"));
  return points <= 10_000 ? points : null;
};

// 1250 → "12.5": a percentage field's value.
export const fromBasisPoints = (points: number) => String(points / 100);

// 1250 → "12.5%" in the viewer's locale.
export const formatPercent = (points: number, locale?: string) =>
  new Intl.NumberFormat(locale, { style: "percent", maximumFractionDigits: 2 }).format(points / 10_000);
