import { ROUTES } from "@/constants/auth";

// Relative to /api/v1.
export const ESTATE_API = {
  ESTATES: "/estates",
  MARKET: "/organizations/current/market",
  UNITS: "/units",
} as const;

export const estateApi = (id: string) => `${ESTATE_API.ESTATES}/${id}`;
export const unitApi = (id: string) => `${ESTATE_API.UNITS}/${id}`;

// Pages under one estate.
export const estatePage = (id: string) => `${ROUTES.ESTATES}/${id}`;
export const estateEditPage = (id: string) => `${ROUTES.ESTATES}/${id}/edit`;
export const estateAboutPage = (id: string) => `${ROUTES.ESTATES}/${id}/about`;
