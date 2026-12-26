import { ROUTES } from "@/constants/auth";

// Relative to /api/v1.
export const TODAY_API = {
  LIST: "/daily-list",
} as const;

// ?rep=<id>: an Owner/Admin looking at someone else's list.
export const TODAY_QUERY = { REP: "rep" } as const;

const ID = /^[a-f0-9]{24}$/;
export const repFrom = (value: string | null | undefined) => (value && ID.test(value) ? value : undefined);

// Whose list, as an API path; the web server and the browser ask for the same.
export const todayListPath = (repId?: string) => (repId ? `${TODAY_API.LIST}?repId=${repId}` : TODAY_API.LIST);
export const todayPage = (repId?: string) => (repId ? `${ROUTES.TODAY}?${TODAY_QUERY.REP}=${repId}` : ROUTES.TODAY);

// How often an open page checks whether the day has changed.
export const DAY_CHECK_MS = 60_000;
