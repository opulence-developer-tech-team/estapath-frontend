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

// How much of its history the Support access page shows; the full record is
// in the Activity log.
export const SUPPORT_PAGE = {
  ENDED_GRANTS: 5,
  ACTIVITY: 10,
};
