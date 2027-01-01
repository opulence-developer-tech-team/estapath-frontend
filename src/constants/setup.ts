import { ROUTES } from "@/constants/auth";

// Relative to /api/v1.
export const SETUP_API = "/setup";

// Words typed in an unfinished step, in this browser's storage: by person,
// company and step; gone when saved, on signing out, and after 7 days.
export const SETUP_WORDS_PREFIX = "estapath:setup:";
export const SETUP_WORDS_DAYS = 7;

// The menu's "Setup checklist" opens Home with a hidden checklist showing.
export const CHECKLIST_PARAM = "checklist";
export const CHECKLIST_PAGE = `${ROUTES.DASHBOARD}?${CHECKLIST_PARAM}=show`;
