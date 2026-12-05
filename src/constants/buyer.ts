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
