// Mirrors OrganizationStatus in estapath-backend/src/organization/enum.ts.
export enum OrganizationStatus {
  Active = "active",
  Suspended = "suspended",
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
// Mirrors AuditAction in estapath-backend/src/auditEvent/enum.ts.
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

// Mirrors FirstHourMoment in estapath-backend/src/platformAdmin/enum.ts.
export enum FirstHourMoment {
  Estate = "estate",
  Plot = "plot",
  Plan = "plan",
  Payment = "payment",
  ImportedPayment = "imported_payment",
}
