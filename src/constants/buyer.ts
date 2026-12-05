import { ROUTES } from "@/constants/auth";

// Relative to /api/v1.
export const BUYER_API = {
  BUYERS: "/buyers",
  EXPORT: "/exports/buyers",
} as const;

export const buyerApi = (id: string) => `${BUYER_API.BUYERS}/${id}`;

// Pages under one buyer.
export const buyerPage = (id: string) => `${ROUTES.BUYERS}/${id}`;
export const buyerEditPage = (id: string) => `${ROUTES.BUYERS}/${id}/edit`;

// The list's page size (the API's default).
export const BUYER_PAGE_SIZE = 50;

// The buyers list's address filters (links from the dashboard).
export const BUYER_QUERY_KEYS = {
  STAGE: "stage",
  ENQUIRED_FROM: "enquiredFrom",
} as const;

export const buyersWithStage = (stage: string) => `${ROUTES.BUYERS}?${BUYER_QUERY_KEYS.STAGE}=${encodeURIComponent(stage)}`;
export const buyersEnquiredFrom = (iso: string) => `${ROUTES.BUYERS}?${BUYER_QUERY_KEYS.ENQUIRED_FROM}=${encodeURIComponent(iso)}`;

// BuyerRow's table columns from md up (shared with its header row).
export const BUYER_ROW_COLUMNS = {
  withAssignee: "md:grid-cols-[minmax(0,1.4fr)_11rem_minmax(0,1.6fr)_minmax(0,1fr)]",
  withoutAssignee: "md:grid-cols-[minmax(0,1.4fr)_11rem_minmax(0,1.6fr)]",
} as const;
