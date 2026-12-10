import type { Metadata } from "next";
import PageUnavailable from "@/components/estatePage/PageUnavailable";
import { publicPageContent } from "@/resources/estatePage";

export const metadata: Metadata = { title: publicPageContent.notAvailableTitle, robots: { index: false, follow: false } };

// An estate page that isn't available: unpublished, archived, its company
// suspended, or no such page. One message for all, so nothing is revealed.
export default function NotFound() {
  return <PageUnavailable gone />;
}
