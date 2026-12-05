// Relative to /api/v1.
export const INSPECTION_API = {
  INSPECTIONS: "/inspections",
} as const;

export const inspectionApi = (id: string) => `${INSPECTION_API.INSPECTIONS}/${id}`;

// The upcoming list starts this long ago, so today's earlier visits that
// still need closing show too.
export const UPCOMING_LOOKBACK_MS = 24 * 60 * 60 * 1000;
