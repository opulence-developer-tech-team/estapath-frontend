import { ROUTES } from "@/constants/auth";
import { buyerApi, buyerPage } from "@/constants/buyer";

// Relative to /api/v1.
export const REMOVAL_API = {
  REMOVALS: "/buyer-removals",
  HIDDEN: "/buyer-removals/hidden",
  GONE: "/buyer-removals/gone",
} as const;

export const buyerRemovalApi = (buyerId: string) => `${buyerApi(buyerId)}/removal`;
export const openRecordApi = (id: string) => `${REMOVAL_API.REMOVALS}/${id}/open`;
export const recordPhotoApi = (id: string, fileId: string) => `${REMOVAL_API.REMOVALS}/${id}/photos/${fileId}`;

export const removeDetailsPage = (buyerId: string) => `${buyerPage(buyerId)}/remove-details`;
// One removed buyer's row, from a sale or a payment that still names them.
export const REMOVED_BUYER_KEY = "buyer";
export const removedBuyerPage = (buyerId: string) => `${ROUTES.SETTINGS_REMOVED_BUYERS}?${REMOVED_BUYER_KEY}=${buyerId}`;

export const REMOVAL_LIMITS = { reason: 300, page: 25 } as const;
