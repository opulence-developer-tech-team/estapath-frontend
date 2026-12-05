import type { Metadata } from "next";
import OwnerOnly from "@/components/dashboard/OwnerOnly";
import CampaignForm from "@/components/campaigns/CampaignForm";

// Rendered after the session loads in the browser (see the layout).
export const instant = false;

export const metadata: Metadata = { title: "Add a campaign" };

export default function Page() {
  return (
    <OwnerOnly>
      <CampaignForm />
    </OwnerOnly>
  );
}
