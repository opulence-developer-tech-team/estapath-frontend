// Relative to /api/v1.
export const INSPECTION_API = {
  INSPECTIONS: "/inspections",
} as const;

export const inspectionApi = (id: string) => `${INSPECTION_API.INSPECTIONS}/${id}`;
// 5d (13 §8): Fill in with AI from the rep's note.
export const outcomeDraftApi = (id: string) => `${inspectionApi(id)}/outcome-draft`;

// The server's limits on an outcome (estapath-backend/src/inspection/constants.ts).
export const OUTCOME_LIMITS = { notes: 2000, repNote: 2000, nextAction: 280 } as const;

// The upcoming list starts this long ago, so today's earlier visits that
// still need closing show too.
export const UPCOMING_LOOKBACK_MS = 24 * 60 * 60 * 1000;
