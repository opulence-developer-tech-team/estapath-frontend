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
}

// Mirrors CookieName in estapath-backend/src/utils/enum.ts (the two
// non-httpOnly hint cookies the proxy reads; the tokens are httpOnly).
export enum SessionHintCookie {
  User = "estapath_session",
  PlatformAdmin = "estapath_platform_session",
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

export enum HttpMethod {
  Get = "GET",
  Post = "POST",
  Patch = "PATCH",
}

// Which kind of session a request belongs to: decides the refresh endpoint
// and the sign-in page after a session ends.
export enum SessionKind {
  User = "user",
  PlatformAdmin = "platform_admin",
}

export enum ButtonVariant {
  Primary = "primary",
  Secondary = "secondary",
  Danger = "danger",
}

export enum BadgeTone {
  Neutral = "neutral",
  Good = "good",
  Bad = "bad",
}
