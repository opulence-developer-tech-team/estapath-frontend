import { ROUTES } from "@/constants/auth";

// Relative to /api/v1.
export const CAMPAIGN_API = {
  CAMPAIGNS: "/campaigns",
} as const;

export const campaignApi = (id: string) => `${CAMPAIGN_API.CAMPAIGNS}/${id}`;
export const campaignLinksApi = (id: string) => `${campaignApi(id)}/links`;
export const campaignLinkApi = (id: string, linkId: string) => `${campaignLinksApi(id)}/${linkId}`;

export const campaignPage = (id: string) => `${ROUTES.CAMPAIGNS}/${id}`;
export const campaignEditPage = (id: string) => `${ROUTES.CAMPAIGNS}/${id}/edit`;

// WhatsApp's prefilled text limit, and the room the " [ref CODE]" takes.
export const CAMPAIGN_MESSAGE_MAX = 121;
