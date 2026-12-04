// Relative to /api/v1.
export const TEAM_API = {
  USERS: "/users",
  INVITATIONS: "/invitations",
  ACCEPT_INVITATION: "/invitations/accept",
  ORGANIZATION: "/organizations/current",
  SUPPORT_STAFF: "/support-access/staff",
  SUPPORT_GRANTS: "/support-access/grants",
  SUPPORT_ACTIVITY: "/support-access/activity",
  AUDIT_EVENTS: "/audit-events",
} as const;

export const SUPPORT_GRANT_HOURS = {
  DEFAULT: 72,
  OPTIONS: [24, 72, 168, 720],
} as const;
