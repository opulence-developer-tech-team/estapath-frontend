import { parsePhoneNumberFromString } from "libphonenumber-js/min";
import { PersonName } from "@/types/user";

// Dates in the viewer's locale; the organisation's own locale and time zone
// are used for business dates from Phase 2 on.
export const formatDateTime = (value: string) =>
  new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(new Date(value));

export const fullName = (person: PersonName) => `${person.firstName} ${person.lastName}`;

// "AO" for Adaeze Okafor: the avatar on team lists.
export const initials = (person: PersonName) =>
  `${person.firstName.trim().charAt(0)}${person.lastName.trim().charAt(0)}`.toUpperCase();

// "Eleko, Ibeju-Lekki, Lagos": an estate's place on one line.
export const placeLine = (location: { area?: string; city?: string; region?: string }) =>
  [location.area, location.city, location.region].filter(Boolean).join(", ");

// "+234 803 123 4567": a stored E.164 number, readable.
export const formatPhone = (e164?: string) => {
  if (!e164) return "";
  const parsed = parsePhoneNumberFromString(e164);
  return parsed ? parsed.formatInternational() : e164;
};

// Digits for wa.me and tel: links.
export const phoneDigits = (e164: string) => e164.replace(/\D/g, "");

// A moment in the organisation's time zone: "4 Dec 2026, 3:00 pm".
export const formatInZone = (value: string, timeZone?: string, locale?: string) =>
  new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short", timeZone }).format(new Date(value));

export const formatDateInZone = (value: string, timeZone?: string, locale?: string) =>
  new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeZone }).format(new Date(value));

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
