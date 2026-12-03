// Relative to /api/v1.
export const PLATFORM_API = {
  LOGIN: "/platform-admin/auth/login",
  LOGOUT: "/platform-admin/auth/logout",
  ME: "/platform-admin/auth/me",
  ORGANIZATIONS: "/platform-admin/organizations",
  HEALTH: "/platform-admin/health",
  AUDIT_EVENTS: "/platform-admin/audit-events",
} as const;

// Full path prefix of every platform-admin API route.
export const PLATFORM_API_PREFIX = "/api/v1/platform-admin";
