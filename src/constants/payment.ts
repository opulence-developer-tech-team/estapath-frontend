import { ROUTES } from "@/constants/auth";
import { saleApi } from "@/constants/sale";

// Relative to /api/v1.
export const PAYMENT_API = {
  PAYMENTS: "/payments",
  RECEIPTS: "/files/receipts",
  SETTINGS: "/organizations/current/settings",
  LOGO: "/organizations/current/logo",
} as const;

export const paymentApi = (id: string) => `${PAYMENT_API.PAYMENTS}/${id}`;
export const paymentActionApi = (id: string, action: "confirm" | "reject" | "match" | "reverse" | "refund") => `${paymentApi(id)}/${action}`;
export const receiptApi = (id: string) => `${PAYMENT_API.RECEIPTS}/${id}`;
export const salePaymentsApi = (saleId: string) => `${saleApi(saleId)}/payments`;
export const salePositionApi = (saleId: string) => `${saleApi(saleId)}/position`;

// Receipts we give a buyer (17 Part A).
export const issuedReceiptsApi = (paymentId: string) => `${paymentApi(paymentId)}/issued-receipts`;
export const issuedReceiptFileApi = (id: string) => `/issued-receipts/${id}/file`;

// Pages.
export const paymentPage = (id: string) => `${ROUTES.PAYMENTS}/${id}`;
// issuedReceiptId: the one to show opened, when it isn't the newest.
export const paymentReceiptPage = (id: string, issuedReceiptId?: string) => `${ROUTES.PAYMENTS}/${id}/receipt${issuedReceiptId ? `?receipt=${issuedReceiptId}` : ""}`;
export const issuedReceiptToldApi = (id: string) => `/issued-receipts/${id}/told`;
export const paymentReversePage = (id: string) => `${ROUTES.PAYMENTS}/${id}/reverse`;
export const paymentRefundPage = (id: string) => `${ROUTES.PAYMENTS}/${id}/refund`;
export const saleRefundPage = (saleId: string) => `${ROUTES.SALES}/${saleId}/refund`;
// read: a receipt read handed over from the buyer page (5c).
export const recordPaymentPage = (link: { buyerId?: string; saleId?: string; read?: string } = {}) => {
  const query = new URLSearchParams(Object.entries(link).filter((entry): entry is [string, string] => Boolean(entry[1])));
  return `${ROUTES.PAYMENT_NEW}${query.size ? `?${query}` : ""}`;
};

// The receipt types the API accepts (it checks the bytes, not this).
export const RECEIPT_ACCEPT = "image/jpeg,image/png,image/webp";
// Matches RECEIPT_MAX_BYTES in the API (5 MB by default); checked there too.
export const RECEIPT_MAX_BYTES = 5 * 1024 * 1024;
// How many buyers the match search shows.
export const MATCH_SEARCH_LIMIT = 8;
