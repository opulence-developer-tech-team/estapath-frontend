// Mirrors the enums in estapath-backend/src/propertyInfo/enum.ts.
export enum PropertyInfoStatus {
  Draft = "draft",
  Approved = "approved",
  Discarded = "discarded",
}

export enum TitleDocumentStatus {
  Obtained = "obtained",
  InProgress = "in_progress",
  NotStarted = "not_started",
}

export enum InfrastructureStatus {
  Done = "done",
  InProgress = "in_progress",
  Planned = "planned",
}

export enum Weekday {
  Monday = "monday",
  Tuesday = "tuesday",
  Wednesday = "wednesday",
  Thursday = "thursday",
  Friday = "friday",
  Saturday = "saturday",
  Sunday = "sunday",
}

// Mirrors FeeTiming in estapath-backend/src/propertyInfo/enum.ts.
export enum FeeTiming {
  WithDeposit = "with_deposit",
  BeforeAllocation = "before_allocation",
  WithDocuments = "with_documents",
  BeforeBuilding = "before_building",
  Yearly = "yearly",
  Other = "other",
}

// Mirrors PhotoKind in estapath-backend/src/estatePhoto/enum.ts.
export enum PhotoKind {
  Site = "site",
  LayoutPlan = "layout_plan",
  EstateMap = "estate_map",
}

// Mirrors PhotoSize: phone (800 px), full (1920 px), share (1200x630 JPEG).
export enum PhotoSize {
  Phone = "phone",
  Full = "full",
  Share = "share",
}

// Mirrors VideoHost in estapath-backend/src/propertyInfo/enum.ts.
export enum VideoHost {
  YouTube = "youtube",
  Instagram = "instagram",
  TikTok = "tiktok",
  Facebook = "facebook",
  GoogleDrive = "google_drive",
}

// Mirrors PageVisitSource in estapath-backend/src/estatePage/enum.ts.
export enum PageVisitSource {
  Campaign = "campaign",
  Share = "share",
  Direct = "direct",
}
