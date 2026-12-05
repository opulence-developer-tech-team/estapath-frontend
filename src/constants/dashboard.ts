// Relative to /api/v1.
export const DASHBOARD_API = {
  SUMMARY: "/dashboard",
} as const;

// Morning until noon, afternoon until 17:00, then evening (organisation time).
export const GREETING_HOURS = { afternoon: 12, evening: 17 } as const;
