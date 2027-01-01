import { ROUTES } from "@/constants/auth";

// Relative to /api/v1.
export const ESTATE_API = {
  ESTATES: "/estates",
  MARKET: "/organizations/current/market",
  UNITS: "/units",
  PAYMENT_PLANS: "/payment-plans",
  PROPERTY_INFO: "/property-info",
  PHOTOS: "/estate-photos",
  SHARES: "/estates/shares",
} as const;

export const estateApi = (id: string) => `${ESTATE_API.ESTATES}/${id}`;
// Many plots in one save, and one new price for many plots.
export const unitsManyApi = `${ESTATE_API.UNITS}/many`;
export const unitPricesApi = `${ESTATE_API.UNITS}/prices`;
export const unitApi = (id: string) => `${ESTATE_API.UNITS}/${id}`;
export const paymentPlanApi = (id: string) => `${ESTATE_API.PAYMENT_PLANS}/${id}`;
export const propertyInfoApi = (id: string) => `${ESTATE_API.PROPERTY_INFO}/${id}`;

// Pages under one estate.
export const estatePage = (id: string) => `${ROUTES.ESTATES}/${id}`;
// The Units tab with "Add many" open (UnitsPanel).
export const ADD_PLOTS_PARAM = "add";
export const estateAddPlotsPage = (id: string) => `${estatePage(id)}?${ADD_PLOTS_PARAM}=plots`;
export const estateEditPage = (id: string) => `${ROUTES.ESTATES}/${id}/edit`;
export const estateAboutPage = (id: string) => `${ROUTES.ESTATES}/${id}/about`;
export const estatePlansPage = (id: string) => `${ROUTES.ESTATES}/${id}/payment-plans`;
export const estateInfoPage = (id: string) => `${ROUTES.ESTATES}/${id}/information`;
export const estateAiPage = (id: string) => `${ROUTES.ESTATES}/${id}/ai`;
// The property information editor, opened at one section (a missing item's link).
export const estateInfoEditPage = (id: string, section: string) => `${estateInfoPage(id)}?edit=${encodeURIComponent(section)}`;

// Asking Estapath AI while the person waits: the API gives the model up to
// 30 s (AI_TIMEOUT_MS) plus its own reads, so the browser waits longer than
// that before calling it a bad connection (the usual limit is 15 s).
export const AI_REQUEST_TIMEOUT_MS = 60_000;

// Estapath AI (Phase 5a), relative to /api/v1.
export const AI_API = {
  SUGGESTIONS: "/ai/suggestions",
  USAGE: "/ai/usage",
} as const;
export const estateAiApi = (id: string) => `/ai/estates/${id}`;
export const aiSuggestionApi = (id: string) => `${AI_API.SUGGESTIONS}/${id}`;

// Estate photos and the public estate page (10 December), relative to /api/v1.
export const estatePhotoApi = (id: string, size: string) => `${ESTATE_API.PHOTOS}/${id}/${size}`;
export const estatePageApi = (id: string) => `${estateApi(id)}/page`;
export const estatePageStatsApi = (id: string) => `${estateApi(id)}/page-stats`;
export const estatePageTab = (id: string) => `${ROUTES.ESTATES}/${id}/page`;
export const PUBLIC_PAGE_API = "/public/estate-pages";
export const publicPageApi = (slug: string) => `${PUBLIC_PAGE_API}/${slug}`;
export const PHOTO_ACCEPT = "image/jpeg,image/png,image/webp";
// Matches PHOTO_MAX_BYTES in the API (12 MB by default); checked there too.
export const PHOTO_MAX_BYTES = 12 * 1024 * 1024;
// Matches the API: photos and video links per version.
export const PHOTO_LIMIT = 20;
export const VIDEO_LIMIT = 10;
// The public page's address: /e/<slug>.
export const PUBLIC_ESTATE_PREFIX = "/e";
