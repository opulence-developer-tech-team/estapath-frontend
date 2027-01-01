import { AuditAction, AuditEntity } from "@/utils/auditEnum";
import { ActorType, AiLimitLevel, FirstHourMoment, InvitationStatus, OrganizationStatus, Permission, PlatformAdminRole, Role, ServiceHealth, SupportGrantStatus, UserStatus } from "@/utils/enum";

// Mirrors IPublicUser in estapath-backend/src/user/interface.ts.
export interface PublicUser {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  role: Role;
  permissions: Permission[];
  status: UserStatus;
  emailVerified: boolean;
  lastLoginAt?: string;
  // This person hid the setup checklist on their Home (doc 19 §B).
  checklistHidden: boolean;
  // An invited sales rep who hasn't seen the tour (doc 19 §C).
  tourWaiting: boolean;
  createdAt: string;
}

// Mirrors IPublicOrganization in estapath-backend/src/organization/interface.ts.
export interface PublicOrganization {
  id: string;
  name: string;
  country: string;
  currency: string;
  timezone: string;
  locale: string;
  // A made-up phone number in the market's national format (UI-M B4).
  phoneExample?: string;
  status: OrganizationStatus;
  currencyLocked: boolean;
  // Q22: payments are verified by someone other than whoever recorded them.
  requireDifferentVerifier: boolean;
  // The company's WhatsApp number (estate pages, WhatsApp campaigns).
  salesPhoneE164: string | null;
  // For receipts and statements (17 §A4); each is optional.
  address: string | null;
  registrationNumber: string | null;
  logoId: string | null;
  // A new company whose setup isn't closed (doc 19).
  settingUp: boolean;
  createdAt: string;
}

export interface SignedInAccount {
  user: PublicUser;
  organization: PublicOrganization;
}

// Mirrors IPublicInvitation in estapath-backend/src/invitation/interface.ts.
export interface PublicInvitation {
  id: string;
  email: string;
  firstName?: string;
  role: Role;
  permissions: Permission[];
  status: InvitationStatus;
  expiresAt: string;
  isExpired: boolean;
  createdAt: string;
}

// GET /invitations/accept/:token
export interface InvitationPreview {
  email: string;
  firstName?: string;
  role: Role;
  organizationName: string;
}

export interface SupportStaffMember {
  id: string;
  name: string;
}

// Mirrors IPublicSupportGrant in estapath-backend/src/supportAccess/interface.ts.
export interface PublicSupportGrant {
  id: string;
  organizationId: string;
  organizationName?: string;
  platformAdminId: string;
  platformAdminName?: string;
  reason: string;
  status: SupportGrantStatus;
  expiresAt: string;
  revokedAt?: string;
  createdAt: string;
}

// Mirrors IPublicAuditEvent in estapath-backend/src/auditEvent/interface.ts.
export interface PublicAuditEvent {
  id: string;
  scope: string;
  organizationId?: string;
  action: AuditAction;
  entity: AuditEntity;
  entityId: string;
  actorType: ActorType;
  actorId?: string;
  actorName?: string;
  subjectName?: string;
  // How much a confirmed, rejected or corrected payment was.
  payment?: { amountMinor: number; currency: string };
  details?: Record<string, unknown>;
  createdAt: string;
}

// Mirrors IAuditEventPage in estapath-backend/src/auditEvent/interface.ts.
export interface AuditEventPage {
  events: PublicAuditEvent[];
  nextCursor: string | null;
}

// Mirrors IPublicMarket in estapath-backend/src/market/interface.ts.
export interface PublicMarket {
  country: string;
  name: string;
  currency: string;
  timezone: string;
  locale: string;
  phoneCountryCode: string;
}

// Mirrors IPublicPlatformAdmin in estapath-backend/src/platformAdmin/interface.ts.
export interface PublicPlatformAdmin {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  role: PlatformAdminRole;
}

export interface PlatformOrganizationRow extends PublicOrganization {
  users: number;
  hasFirstHour: boolean;
  // This month's Estapath AI spend against the organisation's allowance.
  ai: { plan: string; allowanceMicroUsd: number; spentMicroUsd: number };
}

// GET /platform-admin/organizations/:id/first-hour: times only (19 §F2).
export interface FirstHour {
  createdAt: string;
  madeByStaff: boolean;
  // Null until the owner of a company our staff made accepts the invitation.
  startedAt: string | null;
  moments: { moment: FirstHourMoment; at: string | null }[];
  days: number;
  isOver: boolean;
}

export interface FirstHourSheetProps {
  organization: PlatformOrganizationRow;
  onClose: () => void;
}

// GET /platform-admin/organizations (paged, newest first).
export interface PlatformOrganizationPage {
  organizations: PlatformOrganizationRow[];
  total: number;
  page: number;
  pageSize: number;
}

// Mirrors IHealthReport in estapath-backend/src/health/interface.ts.
export interface HealthReport {
  status: ServiceHealth;
  database: ServiceHealth;
  redis: ServiceHealth;
  uptimeSeconds: number;
  time: string;
}

// Mirrors IPlatformAiHealth: this month's spend across every organisation
// against the platform cap.
export interface PlatformAiHealth {
  month: string;
  provider: string;
  spentMicroUsd: number;
  capMicroUsd: number;
  percent: number;
  level: AiLimitLevel;
  warnAtPercent: number;
}

export interface PersonName {
  firstName: string;
  lastName: string;
}
