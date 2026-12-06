// Relative to /api/v1.
export const SEARCH_API = {
  SEARCH: "/search",
} as const;

// The header's search (UI-M F): searched once typing pauses this long, from
// this many characters (the API refuses fewer).
export const SEARCH_DEBOUNCE_MS = 250;
export const SEARCH_MIN_LENGTH = 2;
export const SEARCH_MAX_LENGTH = 100;
