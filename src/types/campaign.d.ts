import { CampaignPlatform, CampaignStatus, DestinationChannel, LeadCaptureMethod, TrackedLinkStatus } from "@/utils/enum";

export interface CampaignStats {
  links: number;
  clicks: number;
  buyers: number;
}

// Mirrors IPublicCampaign in estapath-backend/src/campaign/interface.ts.
export interface PublicCampaign {
  id: string;
  name: string;
  platform: CampaignPlatform;
  refCode: string;
  destinationChannel: DestinationChannel;
  destinationPhoneE164?: string;
  destinationPageId?: string;
  destinationUrl?: string;
  prefilledMessage?: string;
  whatsappMessage?: string;
  leadCaptureMethod: LeadCaptureMethod;
  estateId?: string;
  assignedUserId?: string;
  adSpendMinor?: number;
  currency: string;
  startDate?: string;
  endDate?: string;
  status: CampaignStatus;
  stats: CampaignStats;
  createdAt: string;
}

export interface Utm {
  source?: string;
  medium?: string;
  campaign?: string;
  content?: string;
  term?: string;
}

// Mirrors IPublicTrackedLink in estapath-backend/src/trackedLink/interface.ts.
export interface PublicTrackedLink {
  id: string;
  campaignId: string;
  slug: string;
  url: string;
  label: string;
  adId?: string;
  utmDefaults?: Utm;
  status: TrackedLinkStatus;
  clicks: number;
  createdAt: string;
}

export interface CampaignFormProps {
  campaign?: PublicCampaign;
}

export interface CampaignRowProps {
  campaign: PublicCampaign;
}

export interface CampaignLinksProps {
  campaign: PublicCampaign;
  onChange: () => void;
}

export interface TrackedLinkRowProps {
  campaign: PublicCampaign;
  link: PublicTrackedLink;
  onChange: (link: PublicTrackedLink) => void;
}

// POST /campaigns/detect
export interface RefCodeMatch {
  code: string;
  campaign: PublicCampaign;
}
