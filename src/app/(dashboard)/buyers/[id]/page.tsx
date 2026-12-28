import type { Metadata } from "next";
import { Suspense } from "react";
import BuyerDetail from "@/components/buyers/BuyerDetail";
import { readOnServer, readSession } from "@/lib/serverApi";
import { buyerApi } from "@/constants/buyer";
import { campaignApi } from "@/constants/campaign";
import { ESTATE_API } from "@/constants/estate";
import { INSPECTION_API } from "@/constants/inspection";
import { SALE_API } from "@/constants/sale";
import { TEAM_API } from "@/constants/team";
import { BuyerPageData, PublicBuyer, TimelinePage } from "@/types/buyer";
import { MarketAnswer, PublicEstate } from "@/types/estate";
import { ReceiptToTell } from "@/types/issuedReceipt";
import { PublicCampaign } from "@/types/campaign";
import { PublicInspection } from "@/types/inspection";
import { BuyerSalesData } from "@/types/sale";
import { PublicUser } from "@/types/user";
import { Role } from "@/utils/enum";

export const metadata: Metadata = { title: "Buyer" };

interface PageProps {
  params: Promise<{ id: string }>;
}

const OBJECT_ID = /^[a-f0-9]{24}$/;

// Doc 10 §8 design C: the buyer and every card's first answer are read on
// the web server and streamed in with the page, all or none (one failing,
// the browser reads them all, as before):
// 1. the buyer, their sales, inspections, timeline and the market, and the
//    team (Owner/Admins only: the session says who this is; on a first load
//    the layout's session read is shared, cache());
// 2. then, only if the buyer has them, their estates' names and campaign.
// Another company's buyer, or one a rep may not see, gets the API's
// not-found, which falls back to the browser's read and its "not found".
export default function Page({ params }: PageProps) {
  return (
    <Suspense fallback={<BuyerDetail pending />}>
      <ServerBuyer params={params} />
    </Suspense>
  );
}

async function ServerBuyer({ params }: PageProps) {
  const { id } = await params;
  const initial = OBJECT_ID.test(id) ? await readBuyerPage(id) : null;
  // Keyed by the read: an in-app tap's new answer mounts a new screen (see the dashboard page).
  return <BuyerDetail key={initial?.token} initial={initial} />;
}

const readBuyerPage = async (id: string) => {
  const session = await readSession();
  // No session on the server: the browser reads the session and the page.
  if (!session) return null;
  const isOwner = session.data.user.role === Role.OwnerAdmin;
  const paths = [
    buyerApi(id),
    `${SALE_API.SALES}?buyerId=${id}`,
    `${INSPECTION_API.INSPECTIONS}?buyerId=${id}`,
    `${buyerApi(id)}/timeline`,
    ESTATE_API.MARKET,
    ...(isOwner ? [TEAM_API.USERS] : []),
  ];
  const extras = (data: unknown[]) => {
    const buyer = (data[0] as { buyer: PublicBuyer }).buyer;
    return [...(buyer.interests.estateIds.length ? [ESTATE_API.ESTATES] : []), ...(buyer.campaignId ? [campaignApi(buyer.campaignId)] : [])];
  };
  const read = await readOnServer<unknown[]>("buyer", paths, extras);
  if (!read) return null;
  const [buyer, sales, inspections, timeline, market, ...rest] = read.data;
  const team = isOwner ? (rest.shift() as { users: PublicUser[] }).users : null;
  const theBuyer = (buyer as { buyer: PublicBuyer }).buyer;
  const estates = theBuyer.interests.estateIds.length ? (rest.shift() as { estates: PublicEstate[] }).estates : null;
  const campaign = theBuyer.campaignId ? (rest.shift() as { campaign: PublicCampaign }).campaign : null;
  const data: BuyerPageData = {
    buyer: theBuyer,
    receiptsToTell: (buyer as { receiptsToTell: ReceiptToTell[] }).receiptsToTell,
    sales: sales as BuyerSalesData,
    inspections: (inspections as { inspections: PublicInspection[] }).inspections,
    timeline: timeline as TimelinePage,
    market: (market as MarketAnswer).market,
    team,
    estates,
    campaign,
  };
  return { ...read, data: [data] as [BuyerPageData] };
};
