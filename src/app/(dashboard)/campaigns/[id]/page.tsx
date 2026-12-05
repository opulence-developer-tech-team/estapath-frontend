import type { Metadata } from "next";
import OwnerOnly from "@/components/dashboard/OwnerOnly";
import CampaignDetail from "@/components/campaigns/CampaignDetail";

// Rendered after the session loads in the browser (see the layout).
export const instant = false;

export const metadata: Metadata = { title: "Campaign" };

export default function Page() {
  return (
    <OwnerOnly>
      <CampaignDetail />
    </OwnerOnly>
  );
}
