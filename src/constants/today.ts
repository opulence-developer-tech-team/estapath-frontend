import { ROUTES } from "@/constants/auth";

// Relative to /api/v1.
export const TODAY_API = {
  LIST: "/daily-list",
  BUYERS: "/daily-list/buyers",
} as const;

export const openRowApi = (buyerId: string) => `${TODAY_API.BUYERS}/${buyerId}`;

// ?rep=<id>: an Owner/Admin looking at someone else's list.
export const TODAY_QUERY = { REP: "rep" } as const;

const ID = /^[a-f0-9]{24}$/;
export const repFrom = (value: string | null | undefined) => (value && ID.test(value) ? value : undefined);

// Whose list, as an API path; the web server and the browser ask for the same.
export const todayListPath = (repId?: string) => (repId ? `${TODAY_API.LIST}?repId=${repId}` : TODAY_API.LIST);
export const todayPage = (repId?: string) => (repId ? `${ROUTES.TODAY}?${TODAY_QUERY.REP}=${repId}` : ROUTES.TODAY);

export const rowButtonId = (buyerId: string) => `today-${buyerId}`;

// How often an open page checks whether the day has changed.
export const DAY_CHECK_MS = 60_000;

// The follow-up choices that aren't one of the suggested days.
export const FOLLOW_UP_VALUE = { Keep: "keep", None: "none", Pick: "pick" } as const;
export const FOLLOW_UP_TIME = "09:00";
export const NEXT_ACTION_MAX = 280;
