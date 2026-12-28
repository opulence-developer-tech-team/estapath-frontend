import { ROUTES } from "@/constants/auth";

// Relative to /api/v1.
export const BUYER_API = {
  BUYERS: "/buyers",
  EXPORT: "/exports/buyers",
} as const;

export const buyerApi = (id: string) => `${BUYER_API.BUYERS}/${id}`;

// Pages under one buyer.
export const buyerPage = (id: string) => `${ROUTES.BUYERS}/${id}`;
// The statement (17 §A5): the page, and its API.
export const buyerStatementPage = (id: string) => `${ROUTES.BUYERS}/${id}/statement`;
export const buyerStatementApi = (id: string) => `/buyers/${id}/statement`;
export const buyerStatementsApi = (id: string) => `/buyers/${id}/statements`;
export const statementFileApi = (id: string, statementId: string) => `${buyerStatementsApi(id)}/${statementId}/file`;
export const buyerEditPage = (id: string) => `${ROUTES.BUYERS}/${id}/edit`;

// The list's page size (the API's default).
export const BUYER_PAGE_SIZE = 50;

// The buyers list's address filters (links from the dashboard).
export const BUYER_QUERY_KEYS = {
  STAGE: "stage",
  ENQUIRED_FROM: "enquiredFrom",
  // Phase 6: the Owner's lines on Today.
  NO_REP: "noRep",
  IMPORTED: "imported",
  REP: "rep",
} as const;

export const buyersWithStage = (stage: string) => `${ROUTES.BUYERS}?${BUYER_QUERY_KEYS.STAGE}=${encodeURIComponent(stage)}`;

export const BUYERS_IMPORTED_NO_REP = `${ROUTES.BUYERS}?${BUYER_QUERY_KEYS.NO_REP}=1&${BUYER_QUERY_KEYS.IMPORTED}=1`;
export const buyersOfRep = (repId: string) => `${ROUTES.BUYERS}?${BUYER_QUERY_KEYS.REP}=${repId}`;

// BuyerRow's table columns from md up (shared with its header row).
export const BUYER_ROW_COLUMNS = {
  withAssignee: "md:grid-cols-[minmax(0,1.4fr)_11rem_minmax(0,1.6fr)_minmax(0,1fr)]",
  withoutAssignee: "md:grid-cols-[minmax(0,1.4fr)_11rem_minmax(0,1.6fr)]",
} as const;
