import { cache } from "react";
import { headers } from "next/headers";
import appConfig from "@/lib/config";
import { visitorAddress } from "@/lib/serverRead";
import { publicPageApi } from "@/constants/estate";
import { EstatePageView } from "@/types/estate";
import { PhotoSize } from "@/utils/enum";
import { CallerAgent } from "@/utils/serverEnum";

// The public estate page's data, read on the web server (metadata and page
// share one request per visit). null: not available (404, or an address
// that can't be one); "unavailable": the API couldn't be reached.
export const PAGE_SLUG = /^[a-z0-9-]{3,60}$/;
export const LINK_SLUG = /^[A-Za-z0-9]{7}$/;
export const SHARE_CODE = /^[A-Za-z0-9]{10}$/;

// Doc 10 §8.11 A: the call counts against the visitor's own rate limit,
// not the web server's: it passes on the address the trusted proxy in front
// of us added, and names itself as the web server.
export const loadEstatePage = cache(async (slug: string): Promise<EstatePageView | null | "unavailable"> => {
  if (!PAGE_SLUG.test(slug)) return null;
  const visitor = visitorAddress((await headers()).get("x-forwarded-for"));
  try {
    const res = await fetch(`${appConfig.apiInternalUrl}/api/v1${publicPageApi(slug)}`, {
      cache: "no-store",
      redirect: "manual",
      headers: { Accept: "application/json", "User-Agent": CallerAgent.WebServer, ...(visitor && { "X-Forwarded-For": visitor }) },
      signal: AbortSignal.timeout(10000),
    });
    if (res.status === 404 || res.status === 400) return null;
    if (!res.ok) return "unavailable";
    return ((await res.json()) as { data: { page: EstatePageView } }).data.page;
  } catch {
    return "unavailable";
  }
});

// Addresses the buyer's browser (and WhatsApp's preview robot) loads.
const publicBase = (slug: string) => `${appConfig.apiUrl}/api/v1${publicPageApi(slug)}`;
export const pagePhotoUrl = (slug: string, photoId: string, size: PhotoSize) => `${publicBase(slug)}/photos/${photoId}/${size}`;
export const pageWhatsAppUrl = (slug: string, source: { l?: string; s?: string }) => {
  const query = new URLSearchParams(Object.entries(source).filter((entry): entry is [string, string] => Boolean(entry[1])));
  return `${publicBase(slug)}/whatsapp${query.size ? `?${query}` : ""}`;
};
export const pageVisitUrl = (slug: string) => `${publicBase(slug)}/visits`;

// ?l= and ?s= as they may be passed on; anything else is dropped.
export const pageSource = (search: Record<string, string | string[] | undefined>) => {
  const one = (value: string | string[] | undefined) => (typeof value === "string" ? value : undefined);
  const l = one(search.l);
  const s = one(search.s);
  return { ...(l && LINK_SLUG.test(l) && { l }), ...(s && SHARE_CODE.test(s) && { s }) };
};
