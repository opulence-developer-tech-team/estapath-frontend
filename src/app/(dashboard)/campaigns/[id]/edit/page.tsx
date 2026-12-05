import type { Metadata } from "next";
import OwnerOnly from "@/components/dashboard/OwnerOnly";
import CampaignEdit from "@/components/campaigns/CampaignEdit";

// Rendered after the session loads in the browser (see the layout).
export const instant = false;

export const metadata: Metadata = { title: "Edit campaign" };

export default function Page() {
  return (
    <OwnerOnly>
      <CampaignEdit />
    </OwnerOnly>
  );
}
