// Relative to /api/v1.
export const PLATFORM_API = {
  LOGIN: "/platform-admin/auth/login",
  LOGOUT: "/platform-admin/auth/logout",
  ME: "/platform-admin/auth/me",
  ORGANIZATIONS: "/platform-admin/organizations",
  HEALTH: "/platform-admin/health",
  AUDIT_EVENTS: "/platform-admin/audit-events",
  SUPPORT_GRANTS: "/platform-admin/support/grants",
} as const;

export const firstHourApi = (organizationId: string) => `/platform-admin/organizations/${organizationId}/first-hour`;

// One organisation's team, read-only, under a support grant.
export const supportTeamApi = (organizationId: string) => `/platform-admin/support/organizations/${organizationId}/team`;
export const supportTeamPage = (organizationId: string) => `/platform-admin/support/${organizationId}`;

// Full path prefix of every platform-admin API route.
export const PLATFORM_API_PREFIX = "/api/v1/platform-admin";
