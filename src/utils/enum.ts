export enum AppEnvironment {
  Production = "production",
  Development = "development",
  Test = "test",
}

// The `message` field of every API response.
// Mirrors MessageResponse in estapath-backend/src/utils/enum.ts.
export enum MessageResponse {
  Error = "error",
  Success = "success",
  VerifyEmail = "verify_email",
  Suspended = "suspended",
  Deactivated = "deactivated",
  Conflict = "conflict",
  Unavailable = "unavailable",
  // POST /buyers: a buyer with this phone number already exists (Q34).
  DuplicatePhone = "duplicate_phone",
  // POST /buyers: buyers with the same name exist; send confirmSimilar.
  SimilarNames = "similar_names",
  // POST /payments: the same buyer, amount, day and reference was recorded a
  // short while ago; send confirmDuplicate to record it anyway (A1).
  PossibleDuplicate = "possible_duplicate",
  // The buyer's next follow-up isn't the one the person saw (Phase 6).
  FollowUpChanged = "follow_up_changed",
  // This visit is on a group day: moving it takes the buyer off (17 §B5).
  OnGroupDay = "on_group_day",
  // 17 §B4: somebody else marked them first; a mark that can't be saved.
  MarkedAlready = "marked_already",
  MarkNotSaved = "mark_not_saved",
  OnTheList = "on_the_list",
}

// Mirrors CookieName in estapath-backend/src/utils/enum.ts (the two
// non-httpOnly hint cookies the proxy reads; the tokens are httpOnly).
// What the "home" hint cookie holds: a word, never a path, so no cookie value
// can be found in the web server's log.
export enum HomeHint {
  Today = "today",
  Main = "main",
}

export enum SessionHintCookie {
  User = "estapath_session",
  PlatformAdmin = "estapath_platform_session",
  // Phase 6: which page "/" opens for the person last signed in here. Not a
  // credential: a wrong value only opens the other home page.
  Home = "estapath_home",
}

// Doc 10 §8: the one cookie the web server reads and passes on to the API
// (the access token, 15 minutes). The refresh cookie never reaches it.
export enum SessionCookie {
  Access = "estapath_at",
}

// The User-Agent of every call the web server makes to the API, so the
// API's log and its test-support faults can tell them from a browser's.
export enum CallerAgent {
  WebServer = "estapath-web",
}

// Doc 10 §8.6: why a screen's server read fell back to the browser.
export enum FallbackReason {
  // No access cookie: never signed in here, or more than 15 minutes idle.
  NoCookie = "no-cookie",
  // The API took longer than the wait (3 s).
  Timeout = "timeout",
  // No answer at all: the API is down or unreachable.
  Network = "network",
  // An answer other than 200 (401, 403, 404, 5xx...).
  Status = "status",
  // A redirect, which is never followed.
  Redirect = "redirect",
  // A 200 whose body isn't the API's JSON.
  BadAnswer = "bad-answer",
}

export enum ServerReadResult {
  Used = "server data used",
  Fallback = "fallback",
}

// Mirrors Role in estapath-backend/src/user/enum.ts.
export enum Role {
  OwnerAdmin = "owner_admin",
  SalesRep = "sales_rep",
}

// Mirrors Permission in estapath-backend/src/user/enum.ts.
export enum Permission {
  RecordPayments = "record_payments",
  VerifyPayments = "verify_payments",
  ExportData = "export_data",
}

// Mirrors UserStatus in estapath-backend/src/user/enum.ts.
export enum UserStatus {
  PendingVerification = "pending_verification",
  Active = "active",
  Deactivated = "deactivated",
}

// Mirrors OrganizationStatus in estapath-backend/src/organization/enum.ts.
export enum OrganizationStatus {
  Active = "active",
  Suspended = "suspended",
}

// Mirrors InvitationStatus in estapath-backend/src/invitation/enum.ts.
export enum InvitationStatus {
  Pending = "pending",
  Accepted = "accepted",
  Revoked = "revoked",
}

// Mirrors SupportGrantStatus in estapath-backend/src/supportAccess/enum.ts.
export enum SupportGrantStatus {
  Active = "active",
  Expired = "expired",
  Revoked = "revoked",
}

// Mirrors PlatformAdminRole in estapath-backend/src/platformAdmin/enum.ts.
export enum PlatformAdminRole {
  SuperAdmin = "super_admin",
  Support = "support",
}

// Mirrors ServiceHealth in estapath-backend/src/health/enum.ts.
export enum ServiceHealth {
  Up = "up",
  Down = "down",
  NotConfigured = "not_configured",
}

// Mirrors AuditEntity in estapath-backend/src/auditEvent/enum.ts.
export enum AuditEntity {
  Organization = "organization",
  User = "user",
  Invitation = "invitation",
  Session = "session",
  PlatformAdmin = "platform_admin",
  SupportAccess = "support_access",
  Estate = "estate",
  Unit = "unit",
  PaymentPlan = "payment_plan",
  PropertyInfo = "property_info",
  Buyer = "buyer",
  Campaign = "campaign",
  TrackedLink = "tracked_link",
  Inspection = "inspection",
  Export = "export",
  Sale = "sale",
  Payment = "payment",
  AiSuggestion = "ai_suggestion",
  AiUsage = "ai_usage",
  ImportBatch = "import_batch",
  // 5d: a WhatsApp chat imported onto a buyer.
  ChatImport = "chat_import",
  MetricBaseline = "metric_baseline",
  // Phase 7b: a receipt made for a buyer.
  IssuedReceipt = "issued_receipt",
  // Phase 7b: a group inspection day.
  InspectionDay = "inspection_day",
}

// Mirrors AuditAction in estapath-backend/src/auditEvent/enum.ts.
export enum AuditAction {
  OrganizationCreated = "organization.created",
  OrganizationUpdated = "organization.updated",
  OrganizationSettingsUpdated = "organization.settings_updated",
  OrganizationSuspended = "organization.suspended",
  OrganizationReactivated = "organization.reactivated",
  UserSignedUp = "user.signed_up",
  UserEmailVerified = "user.email_verified",
  UserLoggedIn = "user.logged_in",
  UserLoggedOut = "user.logged_out",
  UserLoggedOutEverywhere = "user.logged_out_everywhere",
  UserPasswordReset = "user.password_reset",
  UserRoleChanged = "user.role_changed",
  UserPermissionsChanged = "user.permissions_changed",
  UserDeactivated = "user.deactivated",
  UserReactivated = "user.reactivated",
  UnverifiedAccountRemoved = "user.unverified_removed",
  SessionReuseDetected = "session.reuse_detected",
  InvitationCreated = "invitation.created",
  InvitationResent = "invitation.resent",
  InvitationRevoked = "invitation.revoked",
  InvitationAccepted = "invitation.accepted",
  PlatformAdminLoggedIn = "platform_admin.logged_in",
  SupportAccessGranted = "support_access.granted",
  SupportAccessRevoked = "support_access.revoked",
  SupportAccessRequest = "support_access.request",
  EstateCreated = "estate.created",
  EstateUpdated = "estate.updated",
  EstateArchived = "estate.archived",
  EstateRestored = "estate.restored",
  UnitCreated = "unit.created",
  UnitUpdated = "unit.updated",
  UnitStatusChanged = "unit.status_changed",
  UnitDeleted = "unit.deleted",
  PaymentPlanCreated = "payment_plan.created",
  PaymentPlanUpdated = "payment_plan.updated",
  PaymentPlanActivated = "payment_plan.activated",
  PaymentPlanDeactivated = "payment_plan.deactivated",
  PaymentPlanDeleted = "payment_plan.deleted",
  PropertyInfoDraftCreated = "property_info.draft_created",
  PropertyInfoDraftUpdated = "property_info.draft_updated",
  PropertyInfoApproved = "property_info.approved",
  PropertyInfoDiscarded = "property_info.discarded",
  BuyerCreated = "buyer.created",
  BuyerUpdated = "buyer.updated",
  BuyerStageChanged = "buyer.stage_changed",
  BuyerAssigned = "buyer.assigned",
  BuyerNextActionSet = "buyer.next_action_set",
  BuyerSwitchChanged = "buyer.switch_changed",
  BuyerDeleted = "buyer.deleted",
  BuyerNoteAdded = "buyer.note_added",
  BuyerNoteHidden = "buyer.note_hidden",
  BuyerCallLogged = "buyer.call_logged",
  BuyerMessageLogged = "buyer.message_logged",
  BuyerMessageCorrected = "buyer.message_corrected",
  BuyerRemindersPaused = "buyer.reminders_paused",
  BuyerCampaignDetected = "buyer.campaign_detected",
  CampaignCreated = "campaign.created",
  CampaignUpdated = "campaign.updated",
  CampaignStatusChanged = "campaign.status_changed",
  CampaignDeleted = "campaign.deleted",
  TrackedLinkCreated = "tracked_link.created",
  TrackedLinkStatusChanged = "tracked_link.status_changed",
  InspectionScheduled = "inspection.scheduled",
  InspectionRescheduled = "inspection.rescheduled",
  InspectionStatusChanged = "inspection.status_changed",
  InspectionOutcomeAdded = "inspection.outcome_added",
  InspectionOutcomeDrafted = "inspection.outcome_drafted",
  ExportBuyers = "export.buyers",
  ExportPayments = "export.payments",
  ExportSales = "export.sales",
  // Phase 4: sales and payments.
  SaleCreated = "sale.created",
  SalePlanChanged = "sale.plan_changed",
  SaleCancelled = "sale.cancelled",
  SaleReallocated = "sale.reallocated",
  SaleUnappliedApplied = "sale.unapplied_applied",
  PaymentRecorded = "payment.recorded",
  PaymentMatched = "payment.matched",
  PaymentRematched = "payment.rematched",
  PaymentConfirmed = "payment.confirmed",
  PaymentRejected = "payment.rejected",
  PaymentVerificationCorrected = "payment.verification_corrected",
  PaymentReversed = "payment.reversed",
  PaymentRefunded = "payment.refunded",
  // Estate photos and the public estate page.
  EstatePhotoUploaded = "estate.photo_uploaded",
  EstatePagePublished = "estate.page_published",
  EstatePageUnpublished = "estate.page_unpublished",
  EstatePageSearchEnginesChanged = "estate.page_search_engines_changed",
  // Phase 5a: Estapath AI
  EstateAiEnabled = "estate.ai_enabled",
  EstateAiDisabled = "estate.ai_disabled",
  EstateAiHandedOver = "estate.ai_handed_over",
  AiSuggestionAccepted = "ai_suggestion.accepted",
  AiSuggestionEdited = "ai_suggestion.edited",
  AiSuggestionRejected = "ai_suggestion.rejected",
  OrganizationAiAllowanceChanged = "organization.ai_allowance_changed",
  AiUsageWarning = "ai_usage.warning",
  AiUsageLimitReached = "ai_usage.limit_reached",
  // Phase 5b: importing records
  ImportUploaded = "import.uploaded",
  ImportMappingSaved = "import.mapping_saved",
  ImportConfirmed = "import.confirmed",
  ImportCompleted = "import.completed",
  ImportFailed = "import.failed",
  ImportUndone = "import.undone",
  ImportAbandoned = "import.abandoned",
  // Phase 5d: WhatsApp chats and their AI suggestions (13-chat-notes-design.md)
  ChatImportUploaded = "chat_import.uploaded",
  ChatImportConfirmed = "chat_import.confirmed",
  ChatImportSaved = "chat_import.saved",
  ChatImportDiscarded = "chat_import.discarded",
  ChatImportAbandoned = "chat_import.abandoned",
  ChatImportRemoved = "chat_import.removed",
  ChatImportReviewed = "chat_import.reviewed",
  MetricBaselineSaved = "metric_baseline.saved",
  IssuedReceiptMade = "issued_receipt.made",
  StatementMade = "statement.made",
  StatementShared = "statement.shared",
  IssuedReceiptShared = "issued_receipt.shared",
  IssuedReceiptTold = "issued_receipt.told",
  InspectionDayMade = "inspection_day.made",
  InspectionDayChanged = "inspection_day.changed",
  InspectionDayCancelled = "inspection_day.cancelled",
  InspectionDayTold = "inspection_day.told",
  InspectionDayClosed = "inspection_day.closed",
  InspectionDayReopened = "inspection_day.reopened",
  InspectionDayGateOn = "inspection_day.gate_on",
  InspectionDayGateOff = "inspection_day.gate_off",
  ChatSuggestionAccepted = "chat_import.suggestion_accepted",
  ChatSuggestionRejected = "chat_import.suggestion_rejected",
  BuyerOptedOut = "buyer.opted_out",
  BuyerOptOutUndone = "buyer.opt_out_undone",
  BuyerSummaryKept = "buyer.summary_kept",
}

// Mirrors ActorType in estapath-backend/src/utils/enum.ts.
export enum ActorType {
  User = "user",
  Ai = "ai",
  System = "system",
  PlatformAdmin = "platform_admin",
}

// Mirrors UnverifiedRemovalReason in estapath-backend/src/unverifiedAccount/enum.ts.
export enum UnverifiedRemovalReason {
  TakenOver = "taken_over",
  Expired = "expired",
}

// Which log a list shows: an organisation's own, or the platform's.
export enum AuditLogKind {
  Organization = "organization",
  Platform = "platform",
}

export enum HttpMethod {
  Get = "GET",
  Post = "POST",
  Put = "PUT",
  Patch = "PATCH",
  Delete = "DELETE",
}

// Which kind of session a request belongs to: decides the refresh endpoint
// and the sign-in page after a session ends.
export enum SessionKind {
  User = "user",
  PlatformAdmin = "platform_admin",
}

// How a menu is laid out: tabs under the header (phone) or a sidebar (desktop).
export enum NavLayout {
  Tabs = "tabs",
  Sidebar = "sidebar",
}

// Which shell a menu sits in (the platform console's header is dark).
export enum NavTheme {
  Light = "light",
  Dark = "dark",
}

export enum ButtonVariant {
  Primary = "primary",
  Secondary = "secondary",
  Danger = "danger",
}

// Badge colours. Good is also "paid"; the money states (Phase 4) each have
// their own so they can be told apart at a glance.
export enum BadgeTone {
  Neutral = "neutral",
  Good = "good",
  Bad = "bad",
  Pending = "pending",
  Overdue = "overdue",
  Rejected = "rejected",
  // Estapath AI only (violet, with the sparkle): never for anything else.
  Ai = "ai",
}

// Mirrors EstateStatus in estapath-backend/src/estate/enum.ts.
export enum EstateStatus {
  Active = "active",
  Archived = "archived",
}

// Mirrors UnitType in estapath-backend/src/unit/enum.ts.
export enum UnitType {
  Plot = "plot",
  House = "house",
  Apartment = "apartment",
  Other = "other",
}

// Accept or reject an AI suggestion (the endpoint's last path part).
export enum SuggestionDecision {
  Accept = "accept",
  Reject = "reject",
}

// Mirrors HouseType in estapath-backend/src/unit/enum.ts (11 December).
export enum HouseType {
  Terrace = "terrace",
  SemiDetached = "semi_detached",
  Detached = "detached",
  Duplex = "duplex",
  Bungalow = "bungalow",
  Other = "other",
}

// Mirrors FinishingLevel in estapath-backend/src/unit/enum.ts.
export enum FinishingLevel {
  Carcass = "carcass",
  SemiFinished = "semi_finished",
  FullyFinished = "fully_finished",
}

// Mirrors UnitStatus in estapath-backend/src/unit/enum.ts.
export enum UnitStatus {
  Available = "available",
  Reserved = "reserved",
  Sold = "sold",
  Allocated = "allocated",
}

// Mirrors the enums in estapath-backend/src/paymentPlan/enum.ts.
export enum DepositType {
  Fixed = "fixed",
  Percent = "percent",
}

export enum InstalmentAmountRule {
  FixedAmount = "fixed_amount",
  EqualSplit = "equal_split",
}

export enum PlanFrequency {
  Monthly = "monthly",
}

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

// Mirrors BuyerStage in estapath-backend/src/buyer/enum.ts (spec §3).
export enum BuyerStage {
  Enquiry = "enquiry",
  Contacted = "contacted",
  Qualified = "qualified",
  InspectionScheduled = "inspection_scheduled",
  InspectionCompleted = "inspection_completed",
  Negotiation = "negotiation",
  Purchased = "purchased",
  PayingInstalments = "paying_instalments",
  FullyPaid = "fully_paid",
  Lost = "lost",
}

// Mirrors BuyerSource in estapath-backend/src/buyer/enum.ts.
export enum BuyerSource {
  WhatsApp = "whatsapp",
  Facebook = "facebook",
  Instagram = "instagram",
  TikTok = "tiktok",
  X = "x",
  Snapchat = "snapchat",
  PhoneCall = "phone_call",
  Sms = "sms",
  Referral = "referral",
  Realtor = "realtor",
  WalkIn = "walk_in",
  Import = "import",
  Other = "other",
}

// Mirrors BuyerLocationType in estapath-backend/src/buyer/enum.ts.
export enum BuyerLocationType {
  InCountry = "in_country",
  Abroad = "abroad",
}

// Mirrors LostReason in estapath-backend/src/buyer/enum.ts.
export enum LostReason {
  Price = "price",
  Location = "location",
  WentElsewhere = "went_elsewhere",
  NoResponse = "no_response",
  NotReady = "not_ready",
  FraudFear = "fraud_fear",
  Other = "other",
}

// Mirrors PreferredChannel in estapath-backend/src/buyer/enum.ts.
export enum PreferredChannel {
  WhatsApp = "whatsapp",
  Sms = "sms",
  Call = "call",
  Messenger = "messenger",
  Instagram = "instagram",
}

// Mirrors BuyerSwitch in estapath-backend/src/buyer/enum.ts.
export enum BuyerSwitch {
  SalesAutomation = "salesAutomation",
  PaymentReminders = "paymentReminders",
}

// Mirrors TimelineKind in estapath-backend/src/timeline/enum.ts.
export enum TimelineKind {
  SystemEvent = "system_event",
  InternalNote = "internal_note",
  Call = "call",
  ConversationMessage = "conversation_message",
}

// Mirrors SystemEventType in estapath-backend/src/timeline/enum.ts.
export enum SystemEventType {
  BuyerCreated = "buyer_created",
  StageChanged = "stage_changed",
  Assigned = "assigned",
  SwitchChanged = "switch_changed",
  NoteHidden = "note_hidden",
  InspectionScheduled = "inspection_scheduled",
  InspectionStatusChanged = "inspection_status_changed",
  CampaignDetected = "campaign_detected",
  SaleCreated = "sale_created",
  SalePlanChanged = "sale_plan_changed",
  SaleReallocated = "sale_reallocated",
  SaleCancelled = "sale_cancelled",
  UnappliedApplied = "unapplied_applied",
  // 5d (13-chat-notes-design.md)
  ChatImported = "chat_imported",
  ChatImportRemoved = "chat_import_removed",
  SuggestionAccepted = "suggestion_accepted",
  OptedOut = "opted_out",
  OptOutUndone = "opt_out_undone",
  MessageMarkedNotSent = "message_marked_not_sent",
  ToldReceiptInvalid = "told_receipt_invalid",
  ToldDayChanged = "told_day_changed",
  InspectionOutcomeAdded = "inspection_outcome_added",
}

// Mirrors CallDirection in estapath-backend/src/timeline/enum.ts.
export enum CallDirection {
  Inbound = "inbound",
  Outbound = "outbound",
}

// Mirrors CallOutcome in estapath-backend/src/timeline/enum.ts.
export enum CallOutcome {
  Answered = "answered",
  NoAnswer = "no_answer",
  Busy = "busy",
  Voicemail = "voicemail",
  Failed = "failed",
}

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

// Mirrors CapturedVia in estapath-backend/src/buyerAttribution/enum.ts (the
// ways a person links a campaign).
export enum CapturedVia {
  Manual = "manual",
  RefCodeInMessage = "ref_code_in_message",
}

// Mirrors InspectionType in estapath-backend/src/inspection/enum.ts.
export enum InspectionType {
  Physical = "physical",
  Video = "video",
}

// Mirrors InspectionStatus in estapath-backend/src/inspection/enum.ts.
export enum InspectionStatus {
  Scheduled = "scheduled",
  Completed = "completed",
  NoShow = "no_show",
  Cancelled = "cancelled",
}

// Mirrors InterestLevel in estapath-backend/src/inspection/enum.ts.
export enum InterestLevel {
  High = "high",
  Medium = "medium",
  Low = "low",
  None = "none",
}

// 5d (13 §8): the outcome fields a Fill in with AI draft left empty.
// Mirrors OutcomeField in estapath-backend/src/inspection/enum.ts.
export enum OutcomeField {
  InterestLevel = "interest_level",
  Objections = "objections",
  Notes = "notes",
  NextAction = "next_action",
  NextActionAt = "next_action_at",
}

// The interface's line icons (components/shared/Icon.tsx).
export enum IconName {
  Home = "home",
  Buyers = "buyers",
  Calendar = "calendar",
  Estate = "estate",
  Megaphone = "megaphone",
  Team = "team",
  Company = "company",
  Activity = "activity",
  Support = "support",
  Shield = "shield",
  Dot = "dot",
  Check = "check",
  Cross = "cross",
  Clock = "clock",
  Alert = "alert",
  Ban = "ban",
  UserPlus = "user-plus",
  Layers = "layers",
  UserQuestion = "user-question",
  ArrowRight = "arrow-right",
  Money = "money",
  Trend = "trend",
  More = "more",
  Plus = "plus",
  Settings = "settings",
  SignOut = "sign-out",
  Search = "search",
  Back = "back",
  Sparkle = "sparkle",
  Upload = "upload",
  ChevronDown = "chevron_down",
  Info = "info",
}

// UI-M E: the shape a page shows while it loads (LoadingState).
export enum LoadingShape {
  List = "list",
  Detail = "detail",
  Form = "form",
  Card = "card",
}

// The part of the day for the dashboard greeting (organisation time).
export enum DayPart {
  Morning = "morning",
  Afternoon = "afternoon",
  Evening = "evening",
}

// Mirrors SaleStatus in estapath-backend/src/sale/enum.ts (derived, never stored).
export enum SaleStatus {
  OnTrack = "on_track",
  Overdue = "overdue",
  FullyPaid = "fully_paid",
  Cancelled = "cancelled",
}

// Mirrors InstalmentState in estapath-backend/src/sale/enum.ts.
export enum InstalmentState {
  Paid = "paid",
  PartPaid = "part_paid",
  Overdue = "overdue",
  Upcoming = "upcoming",
}

// Mirrors CancelBuyerStage in estapath-backend/src/sale/enum.ts.
export enum CancelBuyerStage {
  Negotiation = "negotiation",
  Lost = "lost",
}

// How a sale's terms are chosen on the sale form.
export enum TermsSource {
  Plan = "plan",
  Custom = "custom",
}

// Mirrors PaymentStatus in estapath-backend/src/payment/enum.ts: the badge.
export enum PaymentStatus {
  PendingVerification = "pending_verification",
  Confirmed = "confirmed",
  Rejected = "rejected",
  PartReversed = "part_reversed",
  Reversed = "reversed",
  PartRefunded = "part_refunded",
  Refunded = "refunded",
}

// Mirrors VerificationStatus in estapath-backend/src/paymentState/enum.ts.
export enum VerificationStatus {
  PendingVerification = "pending_verification",
  Confirmed = "confirmed",
  Rejected = "rejected",
}

// Mirrors PaymentList in estapath-backend/src/payment/enum.ts.
export enum PaymentList {
  Verification = "verification",
  Unmatched = "unmatched",
}

// Mirrors PaymentEventType in estapath-backend/src/paymentEvent/enum.ts.
export enum PaymentEventType {
  Matched = "matched",
  VerificationConfirmed = "verification_confirmed",
  VerificationRejected = "verification_rejected",
  Reversed = "reversed",
  Refunded = "refunded",
}

// Mirrors HistoryView in estapath-backend/src/ledger/enum.ts.
export enum HistoryView {
  AsRecorded = "as_recorded",
  AsCorrected = "as_corrected",
}

// The decisions on a payment's page (one form open at a time).
export enum PaymentAction {
  Reject = "reject",
  Correct = "correct",
  Match = "match",
}

// Step-by-step sign-in (UI-M G): the email first, then the password.
export enum SignInStep {
  Email = "email",
  Password = "password",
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

// Mirrors estapath-backend/src/ai/enum.ts and src/llm/enum.ts (Phase 5a).
export enum EstateAiState {
  Off = "off",
  Active = "active",
  Inactive = "inactive",
}

export enum AiReadinessItem {
  PricesAndPlans = "prices_and_plans",
  LocationAndDirections = "location_and_directions",
  TitleDocuments = "title_documents",
  IncludedAndFees = "included_and_fees",
  InspectionTimes = "inspection_times",
  BuyerQuestions = "buyer_questions",
}

export enum AiLimitLevel {
  Ok = "ok",
  Warning = "warning",
  Reached = "reached",
}

export enum AiImpactChange {
  ApproveVersion = "approve_version",
  DeactivatePlan = "deactivate_plan",
  DeletePlan = "delete_plan",
  ArchiveEstate = "archive_estate",
}

export enum AiTask {
  SuggestBuyerQuestions = "suggest_buyer_questions",
  ImportMapColumns = "import_map_columns",
  ImportReadRows = "import_read_rows",
  ImportReadPhoto = "import_read_photo",
  ReceiptReadImage = "receipt_read_image",
  ReceiptReadText = "receipt_read_text",
  ChatRead = "chat_read",
  InspectionOutcome = "inspection_outcome",
  DraftMessage = "draft_message",
}

export enum AiModel {
  Haiku55 = "claude-haiku-5-5",
  Sonnet55 = "claude-sonnet-5-5",
  Opus55 = "claude-opus-5-5",
}

export enum AiRunOutcome {
  Ok = "ok",
  ValidationFailed = "validation_failed",
  Refused = "refused",
  Error = "error",
  Blocked = "blocked",
}

export enum AiSuggestionStatus {
  Pending = "pending",
  Accepted = "accepted",
  Edited = "edited",
  Rejected = "rejected",
  Expired = "expired",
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

// Phase 5b: importing records. Mirrors estapath-backend/src/importBatch/enum.ts.
export enum ImportBatchStatus {
  Uploaded = "uploaded",
  Mapping = "mapping",
  Review = "review",
  DryRun = "dry_run",
  Confirmed = "confirmed",
  Importing = "importing",
  Done = "done",
  Failed = "failed",
  Undoing = "undoing",
  Undone = "undone",
  Abandoned = "abandoned",
}

export enum ImportSourceKind {
  Sheet = "sheet",
  Photo = "photo",
}

export enum ImportField {
  BuyerName = "buyer_name",
  Phone = "phone",
  Email = "email",
  Unit = "unit",
  Price = "price",
  Plan = "plan",
  SaleDate = "sale_date",
  PaymentDate = "payment_date",
  Amount = "payment_amount",
  Reference = "reference",
  Notes = "notes",
  Ignore = "ignore",
}

export enum DateOrder {
  DayFirst = "day_first",
  MonthFirst = "month_first",
}

export enum ImportJobKind {
  Read = "read",
  Convert = "convert",
  DryRun = "dry_run",
  Import = "import",
  Undo = "undo",
}

export enum ImportConfidence {
  High = "high",
  Check = "check",
  Low = "low",
}

export enum ImportRowDecision {
  Import = "import",
  Skip = "skip",
}

export enum ImportValueSource {
  Code = "code",
  Reader = "reader",
  Photo = "photo",
  Person = "person",
}

export enum ImportIssue {
  UnreadableAmount = "unreadable_amount",
  UnreadableDate = "unreadable_date",
  AmbiguousDate = "ambiguous_date",
  FutureDate = "future_date",
  InvalidPhone = "invalid_phone",
  MissingBuyer = "missing_buyer",
  MissingUnit = "missing_unit",
  MissingPrice = "missing_price",
  MissingSaleDate = "missing_sale_date",
  DuplicatePayment = "duplicate_payment",
  PhoneMatchesExistingBuyer = "phone_matches_existing_buyer",
  NameDiffersForPhone = "name_differs_for_phone",
  UnitAlreadySold = "unit_already_sold",
  PlanUnknown = "plan_unknown",
  PaidMoreThanPrice = "paid_more_than_price",
  ConflictingSaleDetails = "conflicting_sale_details",
  NeedsPerson = "needs_person",
  LowConfidence = "low_confidence",
  NotARecord = "not_a_record",
}

export enum ImportSkipReason {
  Blank = "blank",
  Totals = "totals",
  Header = "header",
  NotARecord = "not_a_record",
  Duplicate = "duplicate",
  Person = "person",
}

export enum UndoBlock {
  TooOld = "too_old",
  OtherMoneyOnSale = "other_money_on_sale",
  PaymentChanged = "payment_changed",
  PlanChanged = "plan_changed",
  SaleCancelled = "sale_cancelled",
  DifferentPersonNeeded = "different_person_needed",
  NotFinished = "not_finished",
}

export enum MappingSource {
  Ai = "ai",
  Guess = "guess",
  Person = "person",
}

export enum BulkRowAction {
  AcceptHigh = "accept_high",
  SkipIssue = "skip_issue",
  VerifyAll = "verify_all",
  UnverifyAll = "unverify_all",
}

// The step indicator: upload → map → review → check totals → confirm.
export enum ImportStep {
  Upload = "upload",
  Map = "map",
  Review = "review",
  Totals = "totals",
  Confirm = "confirm",
}

// How a sale's terms are given when the file's plan isn't an estate plan (D3).
export enum PlanChoiceMode {
  Existing = "existing",
  Terms = "terms",
}

// Phase 5c, receipt reading (estapath-backend/src/receipt/enum.ts).
export enum ReceiptInputKind {
  Image = "image",
  Text = "text",
}

export enum MatchConfidence {
  High = "high",
  Medium = "medium",
  Low = "low",
}

export enum ReceiptWarning {
  NotAReceipt = "not_a_receipt",
  CurrencyMismatch = "currency_mismatch",
  AmountNotInText = "amount_not_in_text",
  AmountUnclear = "amount_unclear",
  DateInFuture = "date_in_future",
  DateOld = "date_old",
  DateUnclear = "date_unclear",
  DetailsRemoved = "details_removed",
}

export enum ReceiptDuplicateReason {
  SameReceipt = "same_receipt",
  SameAmountDateReference = "same_amount_date_reference",
}

export enum MatchReasonKind {
  NextInstalment = "next_instalment",
  OverdueInstalments = "overdue_instalments",
  FullBalance = "full_balance",
  SameName = "same_name",
  CloseName = "close_name",
  NarrationName = "narration_name",
  NarrationUnit = "narration_unit",
  ChosenBuyer = "chosen_buyer",
}

// 5d: importing a WhatsApp chat (mirrors estapath-backend/src/chatImport/enum.ts).
export enum ChatImportStatus {
  Parsed = "parsed",
  Saving = "saving",
  Reading = "reading",
  ReadyForReview = "ready_for_review",
  Reviewed = "reviewed",
  Failed = "failed",
  Abandoned = "abandoned",
  Discarded = "discarded",
  Removed = "removed",
}

export enum ChatImportSource {
  File = "file",
  Zip = "zip",
  Paste = "paste",
}

export enum ChatSenderRole {
  Buyer = "buyer",
  Staff = "staff",
  Other = "other",
}

export enum ChatMarker {
  Media = "media",
  Deleted = "deleted",
  MissedCall = "missed_call",
  Continued = "continued",
}

export enum DateOrderFrom {
  File = "file",
  Market = "market",
  Person = "person",
}

// How a chat is added on the first screen.
export enum ChatImportWay {
  File = "file",
  Paste = "paste",
}

// 5d: what a chat read suggests (mirrors estapath-backend/src/aiSuggestion/enum.ts).
export enum ChatSuggestionKind {
  ChatSummary = "chat_summary",
  StageChange = "stage_change",
  NextAction = "next_action",
  BuyerFieldUpdate = "buyer_field_update",
  ChatFlag = "chat_flag",
}

// Mirrors ChatFlagType in estapath-backend/src/chatImport/enum.ts.
export enum ChatFlagType {
  StopContact = "stop_contact",
  PaymentClaim = "payment_claim",
  DiscountRequest = "discount_request",
  PriceTalk = "price_talk",
  TeamPromise = "team_promise",
  FraudWorry = "fraud_worry",
  WantsPerson = "wants_person",
}

// Where a flag's quote came from: the AI, or the word check over every message.
export enum ChatFlagSource {
  Ai = "ai",
  WordCheck = "word_check",
}

// Mirrors ChatDetailField in estapath-backend/src/chatImport/enum.ts.
export enum ChatDetailField {
  Country = "country",
  City = "city",
  Language = "language",
  UnitType = "unit_type",
  Estate = "estate",
  InterestNotes = "interest_notes",
  Channel = "channel",
  Budget = "budget",
}

// Why the AI didn't read a chat (mirrors ChatReadProblem).
export enum ChatReadProblem {
  OverLimit = "over_limit",
  Unusable = "unusable",
  Unavailable = "unavailable",
}

// Phase 6: why a buyer is on the daily list, most urgent first (the API's
// DailyReason).
export enum DailyReason {
  InspectionToday = "inspection_today",
  NewBuyer = "new_buyer",
  FollowUpOverdue = "follow_up_overdue",
  InstalmentOverdue = "instalment_overdue",
  FollowUpToday = "follow_up_today",
  InspectionOutcome = "inspection_outcome",
  InspectionTomorrow = "inspection_tomorrow",
  NoNextStep = "no_next_step",
}

// The one main action of a row (the API's DailyAction).
export enum DailyAction {
  SendMessage = "send_message",
  Call = "call",
  AddPhone = "add_phone",
  RecordOutcome = "record_outcome",
  GiveToRep = "give_to_rep",
  CheckPayment = "check_payment",
  TurnOnReminders = "turn_on_reminders",
  ChooseDate = "choose_date",
  OpenInspection = "open_inspection",
  SetNextStep = "set_next_step",
}

// What a message, or a call made from the daily list, is about (the API's
// MessagePurpose).
export enum MessagePurpose {
  FirstContact = "first_contact",
  FollowUp = "follow_up",
  InspectionConfirm = "inspection_confirm",
  InspectionReminder = "inspection_reminder",
  AfterInspection = "after_inspection",
  AfterNoShow = "after_no_show",
  InstalmentDueSoon = "instalment_due_soon",
  InstalmentDueToday = "instalment_due_today",
  InstalmentOverdue = "instalment_overdue",
}

// Mirrors PaperPurpose in estapath-backend/src/timeline/enum.ts: messages
// that carry a paper of ours. No AI words them, and no follow-up is asked.
export enum PaperPurpose {
  PaymentReceipt = "payment_receipt",
  ReceiptNotValid = "receipt_not_valid",
  BuyerStatement = "buyer_statement",
}

// Mirrors DayPurpose in estapath-backend/src/timeline/enum.ts: messages about
// a group day. The same rules.
export enum DayPurpose {
  Invitation = "day_invitation",
  Changed = "day_changed",
  Cancelled = "day_cancelled",
}

export enum DailySection {
  Due = "due",
  LaterToday = "later_today",
  NoNextStep = "no_next_step",
  None = "none",
}

export enum FollowUpChoice {
  Keep = "keep",
  Set = "set",
  None = "none",
}

export enum FollowUpWhen {
  Tomorrow = "tomorrow",
  InThreeDays = "in_three_days",
  NextWeek = "next_week",
}

export enum BriefLine {
  Budget = "budget",
  InterestedIn = "interested_in",
  LastContact = "last_contact",
  NextInspection = "next_inspection",
  Overdue = "overdue",
  Summary = "summary",
}

export enum ContactStop {
  OptedOut = "opted_out",
  NoPhone = "no_phone",
}

// The bottom sheet an open row shows.
export enum RowSheet {
  Later = "later",
  Call = "call",
  Outcome = "outcome",
  Rep = "rep",
}

// How a message goes out from the person's own phone (15 §7).
export enum MessageChannel {
  WhatsApp = "whatsapp",
  Sms = "sms",
  Messenger = "messenger",
  Instagram = "instagram",
  Copied = "copied",
  Shared = "shared",
}

export enum MessageLanguage {
  English = "en",
  Pidgin = "pcm",
}

export enum MessageAnswer {
  Sent = "sent",
  NotSent = "not_sent",
}

// Where Estapath AI's wording of a message stands on the page (15 §10).
export enum DraftState {
  Asking = "asking",
  // It took the plain message's place.
  Used = "used",
  // It came too late, or after the person began: a button shows it.
  Offered = "offered",
  None = "none",
}

export enum DraftSource {
  Template = "template",
  Ai = "ai",
}

// Performance (16 §2): every figure. Mirrors estapath-backend/src/metrics/enum.ts.
export enum MetricKey {
  Enquiries = "enquiries",
  Qualified = "qualified",
  InspectionsBooked = "inspections_booked",
  InspectionsCompleted = "inspections_completed",
  NoShows = "no_shows",
  Purchases = "purchases",
  SalesValue = "sales_value",
  SalesCancelled = "sales_cancelled",
  Per100 = "per_100",
  FirstContact = "first_contact",
  NotYetContacted = "not_yet_contacted",
  NotTimed = "not_timed",
  OverdueFollowUps = "overdue_follow_ups",
  Collected = "collected",
  Refunded = "refunded",
  KeptAfterRefunds = "kept_after_refunds",
  Outstanding = "outstanding",
  Overdue = "overdue",
  OverdueBuyers = "overdue_buyers",
  Reminded = "reminded",
  PaidAfterReminder = "paid_after_reminder",
  WaitingToBeVerified = "waiting_to_be_verified",
}

// Its sections, each with its own address and request (16 §11.1).
export enum PerformanceSection {
  Sales = "sales",
  Collections = "collections",
  // The Owner's alone.
  Reps = "reps",
  Sources = "sources",
  Ai = "ai",
}

// Mirrors estapath-backend/src/aiSuggestion/enum.ts.
export enum AiSuggestionKind {
  BuyerQuestion = "buyer_question",
  ReceiptMatch = "receipt_match",
  ChatSummary = "chat_summary",
  StageChange = "stage_change",
  NextAction = "next_action",
  BuyerFieldUpdate = "buyer_field_update",
  ChatFlag = "chat_flag",
  InspectionOutcome = "inspection_outcome",
  DraftMessage = "draft_message",
}

export enum PeriodChoice {
  ThisMonth = "this_month",
  LastMonth = "last_month",
  Last3Months = "last_3_months",
  ThisYear = "this_year",
  Custom = "custom",
}

// The figures an Owner/Admin may type for a month before Estapath (16 §9).
export enum BaselineField {
  Enquiries = "enquiries",
  Qualified = "qualified",
  InspectionsBooked = "inspectionsBooked",
  InspectionsCompleted = "inspectionsCompleted",
  Purchases = "purchases",
  AvgFirstContactMinutes = "avgFirstContactMinutes",
  OverdueFollowUps = "overdueFollowUps",
  Collections = "collectionsMinor",
  Outstanding = "outstandingMinor",
  Overdue = "overdueMinor",
  PaidAfterReminder = "paidAfterReminder",
}

export enum ComparisonBasis {
  Measured = "measured",
  // Typed by the company, for a month before Estapath.
  Baseline = "baseline",
  None = "none",
}

export enum RateStep {
  Qualified = "qualified",
  InspectionsBooked = "inspections_booked",
  InspectionsCompleted = "inspections_completed",
  Purchases = "purchases",
}

// How a figure is written.
export enum FigureUnit {
  Count = "count",
  Money = "money",
  Minutes = "minutes",
}

// What it means when a figure goes up (16 §9.2).
export enum UpIs {
  Good = "good",
  Bad = "bad",
  Neither = "neither",
}

export enum ChangeTone {
  Good = "good",
  Bad = "bad",
  Neutral = "neutral",
}

// Mirrors ReceiptStanding in estapath-backend/src/issuedReceipt/enum.ts.
export enum ReceiptStanding {
  Valid = "valid",
  Replaced = "replaced",
  NotValid = "not_valid",
}

// Mirrors ReceiptReason: the two a person may ask for.
export enum ReceiptReason {
  NamesPlot = "names_plot",
  NameCorrected = "name_corrected",
}

// Mirrors InstalmentStanding in estapath-backend/src/buyerStatement/enum.ts.
export enum InstalmentStanding {
  Paid = "paid",
  PartPaid = "part_paid",
  Overdue = "overdue",
  DueThatDay = "due_that_day",
  NotDueYet = "not_due_yet",
}

// Mirrors InspectionDayStatus in estapath-backend/src/inspectionDay/enum.ts.
export enum InspectionDayStatus {
  Open = "open",
  Closed = "closed",
  Cancelled = "cancelled",
}

// Mirrors AddResult in estapath-backend/src/inspectionDay/enum.ts: what
// happened to each buyer someone asked to add to a group day.
export enum AddResult {
  Added = "added",
  Moved = "moved",
  AlreadyOn = "already_on",
  HasVisit = "has_visit",
  NotYours = "not_yours",
  NoSeat = "no_seat",
}

// Mirrors EarlierVisit in estapath-backend/src/inspectionDay/enum.ts.
export enum EarlierVisit {
  Move = "move",
  KeepBoth = "keep_both",
}

// What a person at the gate taps. Mirrors DayMark in
// estapath-backend/src/inspectionDay/enum.ts.
export enum DayMark {
  Came = "came",
  DidNotCome = "did_not_come",
}

// Whose number somebody at the gate gave. Mirrors GateFound, same file.
export enum GateFound {
  Known = "known",
  Taken = "taken",
  New = "new",
  OnTheList = "on_the_list",
}
