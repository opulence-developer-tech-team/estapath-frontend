import { ROUTES } from "@/constants/auth";

// Relative to /api/v1.
export const ESTATE_API = {
  ESTATES: "/estates",
  MARKET: "/organizations/current/market",
  UNITS: "/units",
  PAYMENT_PLANS: "/payment-plans",
  PROPERTY_INFO: "/property-info",
} as const;

export const estateApi = (id: string) => `${ESTATE_API.ESTATES}/${id}`;
export const unitApi = (id: string) => `${ESTATE_API.UNITS}/${id}`;
export const paymentPlanApi = (id: string) => `${ESTATE_API.PAYMENT_PLANS}/${id}`;
export const propertyInfoApi = (id: string) => `${ESTATE_API.PROPERTY_INFO}/${id}`;

// Pages under one estate.
export const estatePage = (id: string) => `${ROUTES.ESTATES}/${id}`;
export const estateEditPage = (id: string) => `${ROUTES.ESTATES}/${id}/edit`;
export const estateAboutPage = (id: string) => `${ROUTES.ESTATES}/${id}/about`;
export const estatePlansPage = (id: string) => `${ROUTES.ESTATES}/${id}/payment-plans`;
export const estateInfoPage = (id: string) => `${ROUTES.ESTATES}/${id}/information`;
