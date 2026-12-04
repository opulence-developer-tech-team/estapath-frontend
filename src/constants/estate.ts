import { ROUTES } from "@/constants/auth";

// Relative to /api/v1.
export const ESTATE_API = {
  ESTATES: "/estates",
  MARKET: "/organizations/current/market",
} as const;

export const estateApi = (id: string) => `${ESTATE_API.ESTATES}/${id}`;

// Pages under one estate.
export const estatePage = (id: string) => `${ROUTES.ESTATES}/${id}`;
export const estateEditPage = (id: string) => `${ROUTES.ESTATES}/${id}/edit`;
