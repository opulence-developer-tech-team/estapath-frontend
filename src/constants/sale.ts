import { ROUTES } from "@/constants/auth";

// Relative to /api/v1.
export const SALE_API = {
  SALES: "/sales",
  PREVIEW: "/sales/preview",
} as const;

export const saleApi = (id: string) => `${SALE_API.SALES}/${id}`;
export const salePlanChangeApi = (id: string) => `${saleApi(id)}/plan-change`;
export const salePlanChangePreviewApi = (id: string) => `${saleApi(id)}/plan-change/preview`;
export const saleCancelApi = (id: string) => `${saleApi(id)}/cancel`;
export const saleApplyUnappliedApi = (id: string) => `${saleApi(id)}/apply-unapplied`;
export const saleReallocateApi = (id: string) => `${saleApi(id)}/reallocate`;

// Pages.
export const salePage = (id: string) => `${ROUTES.SALES}/${id}`;
export const salePlanChangePage = (id: string) => `${ROUTES.SALES}/${id}/change-plan`;
export const saleCancelPage = (id: string) => `${ROUTES.SALES}/${id}/cancel`;
export const saleMoveMoneyPage = (id: string) => `${ROUTES.SALES}/${id}/move-money`;
export const newSalePage = (buyerId: string) => `${ROUTES.BUYERS}/${buyerId}/sales/new`;

// The header money POSTs carry (backend: middleware/idempotency.ts).
export const IDEMPOTENCY_HEADER = "Idempotency-Key";

// A unit list longer than this gets a filter box.
export const UNIT_FILTER_FROM = 12;
