import { AUTH_QUERY_KEYS, ROUTES } from "@/constants/auth";

// Only same-site paths, so a crafted link can't send a user elsewhere after
// signing in.
export const safeRedirect = (value: string | null): string =>
  value && value.startsWith("/") && !value.startsWith("//") ? value : ROUTES.DASHBOARD;

export const withQuery = (path: string, query: Record<string, string>) => `${path}?${new URLSearchParams(query)}`;

export const verifyEmailUrl = (email: string) => withQuery(ROUTES.VERIFY_EMAIL, { [AUTH_QUERY_KEYS.EMAIL]: email });

export const formText = (form: FormData, name: string) => String(form.get(name) ?? "").trim();
