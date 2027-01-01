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
  // The emailed code is right; the password is asked for (doc 19 §D9).
  PasswordNeeded = "password_needed",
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

// Why a request failed (src/lib/axios.ts); axios's own codes.
export enum RequestErrorCode {
  // The server answered, with a 4xx or 5xx.
  Refused = "ERR_BAD_RESPONSE",
  Timeout = "ECONNABORTED",
  Network = "ERR_NETWORK",
  Cancelled = "ERR_CANCELED",
}

// Doc 18 §B: what a signed-in page fetches ahead, one step after another.
export enum FetchAhead {
  // The menu's own screens, two at a time; the links on the page wait.
  Menu = "menu",
  // Every link on the screen, as Next does by itself.
  Everything = "everything",
  // Somebody tapped a link: nothing more is asked for until it has opened.
  Stopped = "stopped",
}
