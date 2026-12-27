import { AUTH_QUERY_KEYS, ROUTES } from "@/constants/auth";

const DEL = 0x7f;
const FIRST_PRINTABLE = 0x20;

const hasBackslashOrControl = (value: string) =>
  [...value].some((char) => char === "\\" || char.charCodeAt(0) < FIRST_PRINTABLE || char.charCodeAt(0) === DEL);

// Both as written and percent-decoded ("/%5Cevil.com" is "/\evil.com").
const isUnsafeText = (value: string) => {
  try {
    return hasBackslashOrControl(value) || hasBackslashOrControl(decodeURIComponent(value));
  } catch {
    return true;
  }
};

// Only paths on this app's own origin, so a crafted ?redirectTo= link can't
// send a user to another site after signing in. Browsers treat "\" like
// "/" and drop control characters, so "/\evil.com" and "/\tevil.com" would
// leave the site; both are refused, as is anything that resolves elsewhere.
export const safeRedirect = (value: string | null, origin: string = window.location.origin): string => {
  if (!value || !value.startsWith("/") || value.startsWith("//") || isUnsafeText(value)) return ROUTES.DASHBOARD;

  try {
    const url = new URL(value, origin);
    // "/..//evil.com" comes down to "//evil.com", which is another site.
    return url.origin === origin && !url.pathname.startsWith("//") ? value : ROUTES.DASHBOARD;
  } catch {
    return ROUTES.DASHBOARD;
  }
};

// Where to go after signing in: the page asked for, or the person's home.
// "/dashboard" is what "/" opened before anyone signed in on this device, so
// for a rep it means home too.
export const afterSignIn = (value: string | null, home: string) => {
  const asked = safeRedirect(value);
  return asked === ROUTES.DASHBOARD ? home : asked;
};

export const withQuery = (path: string, query: Record<string, string>) => `${path}?${new URLSearchParams(query)}`;

export const verifyEmailUrl = (email: string) => withQuery(ROUTES.VERIFY_EMAIL, { [AUTH_QUERY_KEYS.EMAIL]: email });

export const formText = (form: FormData, name: string) => String(form.get(name) ?? "").trim();
