import type { Metadata } from "next";
import { notFound } from "next/navigation";
import PublicEstatePage from "@/components/estatePage/PublicEstatePage";
import PageUnavailable from "@/components/estatePage/PageUnavailable";
import { loadEstatePage, pagePhotoUrl, pageSource } from "@/lib/estatePage";
import { publicPageContent } from "@/resources/estatePage";
import { placeLine } from "@/utils/format";
import { PhotoSize } from "@/utils/enum";

// Rendered per request on the server: the page is the developer's latest
// approved information, and unpublishing must take effect at once.
export const instant = false;

// What WhatsApp, Facebook and X show when the link is pasted: the estate,
// a line about it and the cover (1200x630 JPEG). Search engines skip the
// page unless the developer allowed them.
export async function generateMetadata({ params }: PageProps<"/e/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const page = await loadEstatePage(slug);
  if (!page || page === "unavailable") return { title: publicPageContent.notAvailableTitle, robots: { index: false, follow: false } };
  const description = publicPageContent.description(page.name, placeLine(page.location) ?? "");
  const cover = page.photos[0];
  const title = `${page.name} | ${page.company.name}`;
  return {
    title: { absolute: title },
    description,
    robots: { index: page.searchEngines, follow: page.searchEngines },
    openGraph: {
      type: "website",
      title,
      description,
      siteName: page.company.name,
      ...(cover && { images: [{ url: pagePhotoUrl(page.slug, cover.id, PhotoSize.Share), width: 1200, height: 630, alt: cover.caption || page.name }] }),
    },
    twitter: { card: cover ? "summary_large_image" : "summary", title, description },
  };
}

export default async function Page({ params, searchParams }: PageProps<"/e/[slug]">) {
  const { slug } = await params;
  const page = await loadEstatePage(slug);
  if (page === "unavailable") return <PageUnavailable />;
  if (!page) notFound();
  return <PublicEstatePage page={page} source={pageSource(await searchParams)} />;
}
