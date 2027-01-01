import { ROUTES } from "@/constants/auth";

// Relative to /api/v1.
export const TODAY_API = {
  LIST: "/daily-list",
  BUYERS: "/daily-list/buyers",
} as const;

export const openRowApi = (buyerId: string) => `${TODAY_API.BUYERS}/${buyerId}`;

// ?rep=<id>: an Owner/Admin looking at someone else's list. ?tour: a sales
// rep asked to be shown around.
export const TODAY_QUERY = { REP: "rep", TOUR: "tour" } as const;
export const TOUR_PAGE = `${ROUTES.TODAY}?${TODAY_QUERY.TOUR}=show`;

const ID = /^[a-f0-9]{24}$/;
export const repFrom = (value: string | null | undefined) => (value && ID.test(value) ? value : undefined);

// Whose list, as an API path; the web server and the browser ask for the same.
export const todayListPath = (repId?: string) => (repId ? `${TODAY_API.LIST}?repId=${repId}` : TODAY_API.LIST);
export const todayPage = (repId?: string) => (repId ? `${ROUTES.TODAY}?${TODAY_QUERY.REP}=${repId}` : ROUTES.TODAY);

export const rowButtonId = (buyerId: string) => `today-${buyerId}`;

export const messagesApi = (buyerId: string) => `/buyers/${buyerId}/messages`;
export const draftApi = (buyerId: string) => `/buyers/${buyerId}/message-drafts`;
// The page stops waiting for the AI's wording after this (15 §10).
export const DRAFT_WAIT_MS = 8000;

// Before a message is opened the server must have said, this recently, that
// the buyer may be contacted (15 §7.3).
export const CHECK_MAX_AGE_MS = 60_000;
export const CHECK_EVERY_MS = 45_000;
export const MESSAGE_MAX = 1000;
export const QUESTION_DAYS = 7;
export const OPEN_MESSAGES_KEY = "estapath_open_messages";

// How often an open page checks whether the day has changed.
export const DAY_CHECK_MS = 60_000;

// The follow-up choices that aren't one of the suggested days.
export const FOLLOW_UP_VALUE = { Keep: "keep", None: "none", Pick: "pick" } as const;
export const FOLLOW_UP_TIME = "09:00";
export const NEXT_ACTION_MAX = 280;
