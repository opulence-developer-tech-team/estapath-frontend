import { GREETING_HOURS } from "@/constants/dashboard";
import { PersonName } from "@/types/user";
import { DayPart } from "@/utils/enum";

// Dates in the viewer's locale; the organisation's own locale and time zone
// are used for business dates from Phase 2 on.
export const formatDateTime = (value: string) =>
  new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(new Date(value));

export const fullName = (person: PersonName) => `${person.firstName} ${person.lastName}`;

// "AO" for Adaeze Okafor: the avatar on team lists.
export const initials = (person: PersonName) =>
  `${person.firstName.trim().charAt(0)}${person.lastName.trim().charAt(0)}`.toUpperCase();

// "Eleko, Ibeju-Lekki, Lagos": a place on one line, each part once ("Lekki,
// Lagos", not "Lekki, Lagos, Lagos" when the city and the state share a name).
const placeKey = (part: string) => part.trim().replace(/[.\s]+$/, "").toLowerCase();
export const placeLine = (location: { area?: string; city?: string; region?: string }) => {
  const parts: string[] = [];
  for (const part of [location.area, location.city, location.region]) {
    const text = part?.trim();
    if (text && !parts.some((kept) => placeKey(kept) === placeKey(text))) parts.push(text);
  }
  return parts.join(", ");
};

// Digits for wa.me and tel: links.
export const phoneDigits = (e164: string) => e164.replace(/\D/g, "");

// A moment in the organisation's time zone: "4 Dec 2026, 3:00 pm".
export const formatInZone = (value: string, timeZone?: string, locale?: string) =>
  new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short", timeZone }).format(new Date(value));

export const formatDateInZone = (value: string, timeZone?: string, locale?: string) =>
  new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeZone }).format(new Date(value));

// A calendar date ("2027-01-05", no time and no zone: a due date, a sale
// date): "5 Jan 2027", the same day everywhere.
export const formatCalendarDate = (date: string, locale?: string) =>
  new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeZone: "UTC" }).format(new Date(`${date}T00:00:00Z`));

// Parts read as one English list: "a", "a and b", "a, b, and c".
export const joinList = (parts: string[]) =>
  parts.length < 3 ? parts.join(" and ") : `${parts.slice(0, -1).join(", ")}, and ${parts[parts.length - 1]}`;

// A calendar date some days on: addDaysToDate("2026-12-30", 3) is "2027-01-02".
export const addDaysToDate = (date: string, days: number) => new Date(Date.parse(`${date}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);

// Today's calendar date in a time zone: "2026-12-05".
// The calendar day a moment falls on in a time zone (a payment's paidAt is
// midnight there, which is the day before in UTC east of Greenwich).
export const dateInZone = (value: string, timeZone: string) => {
  const parts = zonedParts(new Date(value), timeZone);
  return `${parts.year}-${parts.month}-${parts.day}`;
};

// `at`: the moment to read the date of (default now). Doc 10 §8.11: a
// screen rendered on the web server passes when its data was read, so the
// server and the phone agree on "today".
export const todayInZone = (timeZone: string, at: Date = new Date()) => {
  const parts = zonedParts(at, timeZone);
  return `${parts.year}-${parts.month}-${parts.day}`;
};

// A calendar date some months later, the day clamped to the month's end
// (31 Jan + 1 month is 28 or 29 Feb), as the schedule does.
export const addMonthsToDate = (date: string, months: number) => {
  const [year, month, day] = date.split("-").map(Number);
  const target = new Date(Date.UTC(year, month - 1 + months, 1));
  const lastDay = new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0)).getUTCDate();
  target.setUTCDate(Math.min(day, lastDay));
  return target.toISOString().slice(0, 10);
};

// The wall-clock parts of an instant in a time zone.
const zonedParts = (instant: Date, timeZone: string) => {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).formatToParts(instant);
  const get = (type: string) => parts.find((part) => part.type === type)?.value ?? "00";
  return { year: get("year"), month: get("month"), day: get("day"), hour: get("hour"), minute: get("minute") };
};

// An instant → a datetime-local field's value in the time zone.
export const toZonedInput = (value: string, timeZone: string) => {
  const p = zonedParts(new Date(value), timeZone);
  return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`;
};

// A datetime-local value read in the time zone → ISO (UTC). The offset is
// worked out twice so a daylight-saving change between the two is caught.
export const fromZonedInput = (local: string, timeZone: string): string | null => {
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(local);
  if (!match) return null;
  const [, y, mo, d, h, mi] = match.map(Number);
  const asUtc = Date.UTC(y, mo - 1, d, h, mi);
  const offsetAt = (instant: number) => {
    const p = zonedParts(new Date(instant), timeZone);
    return Date.UTC(Number(p.year), Number(p.month) - 1, Number(p.day), Number(p.hour), Number(p.minute)) - instant;
  };
  let instant = asUtc - offsetAt(asUtc);
  instant = asUtc - offsetAt(instant);
  return new Date(instant).toISOString();
};

// The hour (0–23) in a time zone.
export const hourInZone = (at: Date, timeZone?: string) =>
  Number(new Intl.DateTimeFormat("en-GB", { hour: "2-digit", hourCycle: "h23", timeZone }).format(at));

// The greeting's part of the day.
export const dayPart = (hour: number) => (hour < GREETING_HOURS.afternoon ? DayPart.Morning : hour < GREETING_HOURS.evening ? DayPart.Afternoon : DayPart.Evening);

// "Monday 11 January" for a calendar date.
export const formatLongDay = (date: string, locale?: string) =>
  new Intl.DateTimeFormat(locale, { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }).format(new Date(`${date}T00:00:00Z`));

// "Thu, 14 Jan" for a calendar date.
export const formatShortDay = (date: string, locale?: string) =>
  new Intl.DateTimeFormat(locale, { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(`${date}T00:00:00Z`));

// "6:10 am" in a time zone.
export const timeInZone = (at: Date, timeZone?: string) =>
  new Intl.DateTimeFormat("en-GB", { hour: "numeric", minute: "2-digit", hour12: true, timeZone }).format(at).toLowerCase();
