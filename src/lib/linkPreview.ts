import type { Metadata } from "next";
import { sharedContent } from "@/resources/shared";

// Drawn by scripts/build-link-picture.mjs. WhatsApp wants a picture under
// 600 KB and at least 300 px wide (doc 19 §E).
export const LINK_PICTURE = { url: "/assets/brand/estapath-link.png", width: 1200, height: 630 };

// What WhatsApp, Facebook and X show when one of our own addresses is
// pasted: a title without the brand, the tagline and our picture. `path` is
// left out of the general one: it belongs to no page.
export const linkPreview = (title: string, path?: string): Pick<Metadata, "openGraph" | "twitter"> => ({
  openGraph: {
    type: "website",
    title,
    description: sharedContent.tagline,
    siteName: sharedContent.appName,
    ...(path && { url: path }),
    images: [{ ...LINK_PICTURE, alt: sharedContent.homeTitle }],
  },
  twitter: { card: "summary_large_image", title, description: sharedContent.tagline },
});
