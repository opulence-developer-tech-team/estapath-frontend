import { metricsContent, UP_IS } from "@/resources/metrics";
import { Figure, MetricFilters, MetricPeriod } from "@/types/metrics";
import { BaselineField, ChangeTone, ComparisonBasis, FigureUnit, MetricKey, PerformanceSection, PeriodChoice, UpIs } from "@/utils/enum";
import { addMonthsToDate } from "@/utils/format";
import { currencyExponent, formatMoney } from "@/utils/money";

const parse = (date: string) => new Date(`${date}T00:00:00Z`);
const firstOfMonth = (date: string) => `${date.slice(0, 8)}01`;
const lastOfMonth = (date: string) => new Date(Date.UTC(Number(date.slice(0, 4)), Number(date.slice(5, 7)), 0)).toISOString().slice(0, 10);

// The dates a quick choice stands for; this month needs none in the address.
export const datesFor = (choice: PeriodChoice, today: string): Pick<MetricFilters, "from" | "to"> => {
  const month = firstOfMonth(today);
  if (choice === PeriodChoice.LastMonth) {
    const from = addMonthsToDate(month, -1);
    return { from, to: lastOfMonth(from) };
  }
  if (choice === PeriodChoice.Last3Months) return { from: addMonthsToDate(month, -2), to: today };
  if (choice === PeriodChoice.ThisYear) return { from: `${today.slice(0, 4)}-01-01`, to: today };
  return {};
};

// Which quick choice these dates are, if one.
export const choiceFor = (from: string, to: string, today: string): PeriodChoice => {
  if (from === firstOfMonth(today) && to === today) return PeriodChoice.ThisMonth;
  for (const choice of [PeriodChoice.LastMonth, PeriodChoice.Last3Months, PeriodChoice.ThisYear]) {
    const dates = datesFor(choice, today);
    if (dates.from === from && dates.to === to) return choice;
  }
  return PeriodChoice.Custom;
};

// "July 2026", "1–20 August 2026", "26 July – 4 August 2026". `short` leaves
// out the year when it is this one: "June", "1–20 July".
export const periodName = (from: string, to: string, today: string, locale?: string, short = false) => {
  const words = (date: string, options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(locale, { ...options, timeZone: "UTC" }).format(parse(date));
  const year = !short || to.slice(0, 4) !== today.slice(0, 4) ? ` ${to.slice(0, 4)}` : "";
  const month = (date: string) => words(date, { month: "long" });
  const day = (date: string) => String(Number(date.slice(8)));
  if (from === firstOfMonth(from) && to === lastOfMonth(from)) return `${month(from)}${year}`;
  if (from === to) return `${day(from)} ${month(from)}${year}`;
  if (from.slice(0, 7) === to.slice(0, 7)) return `${day(from)}–${day(to)} ${month(to)}${year}`;
  const firstYear = from.slice(0, 4) !== to.slice(0, 4) ? ` ${from.slice(0, 4)}` : "";
  return `${day(from)} ${month(from)}${firstYear} – ${day(to)} ${month(to)}${firstYear ? ` ${to.slice(0, 4)}` : year}`;
};

// "2026-05" → "May 2026", or "May" when short and this year.
export const monthName = (month: string, today: string, locale?: string, short = false) => periodName(`${month}-01`, lastOfMonth(`${month}-01`), today, locale, short);

// What the figures are compared with, in words. A typed month has its own
// name, whichever part of this month is chosen.
export const earlierNames = ({ comparison, today }: MetricPeriod, locale?: string) =>
  comparison.basis === ComparisonBasis.Baseline && comparison.baselineMonth
    ? { earlierName: monthName(comparison.baselineMonth, today, locale, true), monthName: monthName(comparison.baselineMonth, today, locale) }
    : { earlierName: periodName(comparison.from, comparison.to, today, locale, true) };

// Part of a month beside a whole typed one: only the average is compared.
export const isPartMonth = ({ from, to, comparison }: MetricPeriod) => comparison.basis === ComparisonBasis.Baseline && !(from === firstOfMonth(from) && to === lastOfMonth(from));

export const BASELINE_MONEY: BaselineField[] = [BaselineField.Collections, BaselineField.Outstanding, BaselineField.Overdue];

// Hours as typed: "10.5" → 630 minutes, and back. Two decimals always come
// back to the same minute.
export const hoursToMinutes = (text: string): number | null => {
  const cleaned = text.replace(/[\s,]/g, "");
  return /^\d+(\.\d{1,2})?$/.test(cleaned) ? Math.round(Number(cleaned) * 60) : null;
};
export const minutesToHours = (minutes: number) => String(Number((minutes / 60).toFixed(2)));

// 1,440 → "1 day"; 320 → "5 h 20 min"; 3,000 → "2 days 2 h".
export const duration = (minutes: number) => {
  const [days, hours, rest] = [Math.floor(minutes / 1440), Math.floor((minutes % 1440) / 60), minutes % 60];
  if (days) return `${days} ${days === 1 ? "day" : "days"}${hours ? ` ${hours} h` : ""}`;
  if (hours) return `${hours} h${rest ? ` ${rest} min` : ""}`;
  return `${rest} min`;
};

export const writeFigure = (value: number, unit: FigureUnit, currency: string, locale?: string) =>
  unit === FigureUnit.Money ? formatMoney(value, currency, locale) : unit === FigureUnit.Minutes ? duration(value) : new Intl.NumberFormat(locale).format(value);

// For the top of a bar: "₦12.3B". The exact amount is one tap away.
export const shortFigure = (value: number, unit: FigureUnit, currency: string, locale?: string) => {
  const isMoney = unit === FigureUnit.Money;
  return new Intl.NumberFormat(locale, { notation: "compact", maximumSignificantDigits: 3, ...(isMoney && { style: "currency", currency }) }).format(isMoney ? value / 10 ** currencyExponent(currency) : value);
};

// Plain words for a change (16 §9.2): never a percentage, and the colour only
// repeats what the words say. null: nothing to compare with.
export const changeWords = (metric: MetricKey, figure: Figure, unit: FigureUnit, earlierName: string, currency: string, locale?: string) => {
  const { difference } = figure;
  if (difference === undefined) return null;
  if (difference === 0) return { text: metricsContent.same(earlierName), tone: ChangeTone.Neutral, up: null };
  const up = difference > 0;
  const size = writeFigure(Math.abs(difference), unit, currency, locale);
  const say = unit === FigureUnit.Minutes ? (up ? metricsContent.slower : metricsContent.faster) : up ? metricsContent.more : unit === FigureUnit.Money ? metricsContent.less : metricsContent.fewer;
  const upIs = UP_IS[metric] ?? UpIs.Neither;
  const tone = upIs === UpIs.Neither ? ChangeTone.Neutral : (upIs === UpIs.Good) === up ? ChangeTone.Good : ChangeTone.Bad;
  return { text: say(size, earlierName), tone, up };
};

export const TONE_TEXT: Record<ChangeTone, string> = {
  [ChangeTone.Good]: "text-c047857",
  [ChangeTone.Bad]: "text-cbe123c",
  [ChangeTone.Neutral]: "text-c5b6b80",
};

// The section a figure's list goes back to.
export const sectionOf = (metric: MetricKey): PerformanceSection => SECTION_METRICS.find(([, metrics]) => metrics.includes(metric))?.[0] ?? PerformanceSection.Sales;
const SECTION_METRICS: [PerformanceSection, MetricKey[]][] = [
  [
    PerformanceSection.Collections,
    [MetricKey.Collected, MetricKey.Refunded, MetricKey.Outstanding, MetricKey.Overdue, MetricKey.OverdueBuyers, MetricKey.Reminded, MetricKey.PaidAfterReminder, MetricKey.WaitingToBeVerified],
  ],
];

// Figures about one day, the last of the dates; and those about now.
export const STANDING: MetricKey[] = [MetricKey.Outstanding, MetricKey.Overdue, MetricKey.OverdueBuyers];
export const RIGHT_NOW: MetricKey[] = [MetricKey.OverdueFollowUps, MetricKey.WaitingToBeVerified];
