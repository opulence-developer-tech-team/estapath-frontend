// Mirrors CampaignPlatform in estapath-backend/src/campaign/enum.ts.
export enum CampaignPlatform {
  WhatsApp = "whatsapp",
  PhoneCall = "phone_call",
  Sms = "sms",
  Facebook = "facebook",
  Instagram = "instagram",
  TikTok = "tiktok",
  Snapchat = "snapchat",
  X = "x",
}

// Mirrors DestinationChannel in estapath-backend/src/campaign/enum.ts.
export enum DestinationChannel {
  WhatsApp = "whatsapp",
  Messenger = "messenger",
  Instagram = "instagram",
  ExternalLink = "external_link",
  // The campaign's estate's public page (10 December).
  EstatePage = "estate_page",
}

// Mirrors LeadCaptureMethod in estapath-backend/src/campaign/enum.ts (Stage 1 methods).
export enum LeadCaptureMethod {
  TrackedLink = "tracked_link",
  QrCode = "qr_code",
}

// Mirrors CampaignStatus in estapath-backend/src/campaign/enum.ts.
export enum CampaignStatus {
  Active = "active",
  Paused = "paused",
  Ended = "ended",
}

// Mirrors TrackedLinkStatus in estapath-backend/src/trackedLink/enum.ts.
export enum TrackedLinkStatus {
  Active = "active",
  Disabled = "disabled",
}
