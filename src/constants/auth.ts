// Pages.
export const ROUTES = {
  HOME: "/",
  DASHBOARD: "/dashboard",
  TODAY: "/today",
  SETUP: "/setup",
  SIGN_IN: "/sign-in",
  SIGN_UP: "/sign-up",
  VERIFY_EMAIL: "/verify-email",
  FORGOT_PASSWORD: "/forgot-password",
  RESET_PASSWORD: "/reset-password",
  ACCEPT_INVITE: "/accept-invite",
  // Where Google's answer ends; never anything after the address (doc 19 §D1).
  GOOGLE: "/google",
  SETTINGS_TEAM: "/settings/team",
  SETTINGS_ORGANIZATION: "/settings/organization",
  SETTINGS_SECURITY: "/settings/security",
  SETTINGS_REMOVED_BUYERS: "/settings/removed-buyers",
  SETTINGS_SUPPORT: "/settings/support-access",
  SETTINGS_ACTIVITY: "/settings/activity",
  SETTINGS_AI_USAGE: "/settings/ai-usage",
  ESTATES: "/estates",
  ESTATE_NEW: "/estates/new",
  BUYERS: "/buyers",
  BUYER_NEW: "/buyers/new",
  SALES: "/sales",
  PAYMENTS: "/payments",
  PAYMENT_NEW: "/payments/new",
  COLLECTIONS: "/collections",
  PERFORMANCE: "/performance",
  CAMPAIGNS: "/campaigns",
  INSPECTIONS: "/inspections",
  CAMPAIGN_NEW: "/campaigns/new",
  IMPORTS: "/imports",
  IMPORT_NEW: "/imports/new",
  PLATFORM_LOGIN: "/platform-admin/login",
  PLATFORM_HOME: "/platform-admin",
  PLATFORM_HEALTH: "/platform-admin/health",
  PLATFORM_SUPPORT: "/platform-admin/support",
  PLATFORM_LOG: "/platform-admin/log",
} as const;

// Signed-in pages; the proxy sends visitors without a session to sign in.
export const PROTECTED_PREFIXES = ["/dashboard", "/today", "/setup", "/settings", "/estates", "/buyers", "/campaigns", "/inspections", "/sales", "/payments", "/collections", "/performance", "/imports"] as const;
export const PLATFORM_PREFIX = "/platform-admin";

// Relative to /api/v1, which useHttp prepends.
export const AUTH_API = {
  SIGN_UP: "/auth/sign-up",
  VERIFY_EMAIL: "/auth/verify-email",
  RESEND_OTP: "/auth/resend-otp",
  LOGIN: "/auth/login",
  LOGOUT: "/auth/logout",
  LOGOUT_EVERYWHERE: "/auth/logout-everywhere",
  ME: "/auth/me",
  FIRST_STEPS: "/auth/me/first-steps",
  REQUEST_PASSWORD_RESET: "/auth/request-password-reset",
  RESET_PASSWORD: "/auth/reset-password",
  GOOGLE: "/auth/google",
  GOOGLE_START: "/auth/google/start",
  GOOGLE_PENDING: "/auth/google/pending",
  GOOGLE_FINISH: "/auth/google/finish",
  GOOGLE_JOIN: "/auth/google/join",
  GOOGLE_TAKE_OFF: "/auth/google/take-off",
  WAYS_IN: "/auth/me/ways-in",
  FIRST_PASSWORD: "/auth/password",
  MARKETS: "/markets",
} as const;

// Full paths, used by the refresh in src/lib/axios.ts.
export const REFRESH_PATHS = {
  USER: "/api/v1/auth/refresh",
  PLATFORM_ADMIN: "/api/v1/platform-admin/auth/refresh",
} as const;

// Writes that save nothing (signing in or out, asking for a code): a timeout
// on one is just "try again", never "this may have been saved" (A1).
export const NOT_A_SAVE_PATHS = [
  AUTH_API.LOGIN,
  AUTH_API.LOGOUT,
  AUTH_API.LOGOUT_EVERYWHERE,
  AUTH_API.RESEND_OTP,
  AUTH_API.GOOGLE_START,
  AUTH_API.GOOGLE_JOIN,
  AUTH_API.REQUEST_PASSWORD_RESET,
  "/platform-admin/auth/",
];

// A 401 from these means "wrong credentials", not "session expired", so no
// refresh is tried.
export const NO_REFRESH_PATHS = [
  "/api/v1/auth/login",
  "/api/v1/auth/refresh",
  "/api/v1/auth/sign-up",
  "/api/v1/auth/verify-email",
  "/api/v1/auth/google/start",
  "/api/v1/auth/google/pending",
  "/api/v1/auth/google/finish",
  "/api/v1/auth/logout",
  "/api/v1/platform-admin/auth/login",
  "/api/v1/platform-admin/auth/refresh",
  "/api/v1/platform-admin/auth/logout",
] as const;

// Match the API's rules (estapath-backend/src/utils/validator.ts) so the
// form can say what is wrong before sending.
export const AUTH_RULES = {
  PASSWORD_MIN_LENGTH: 8,
  PASSWORD_MAX_LENGTH: 128,
  OTP_LENGTH: 6,
  EMAIL_PATTERN: /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/,
} as const;

export const AUTH_QUERY_KEYS = {
  REDIRECT_TO: "redirectTo",
  EMAIL: "email",
  TOKEN: "token",
  PASSWORD_CHANGED: "passwordChanged",
} as const;
