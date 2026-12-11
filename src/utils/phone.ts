import { parsePhoneNumberFromString } from "libphonenumber-js/min";

// "+234 803 123 4567": a stored E.164 number, readable. In its own module
// (Part B, 11 December): its phone data is 29 KB, so only screens that show
// phone numbers load it (the search box loads it when results come).
export const formatPhone = (e164?: string) => {
  if (!e164) return "";
  const parsed = parsePhoneNumberFromString(e164);
  return parsed ? parsed.formatInternational() : e164;
};
