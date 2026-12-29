"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "@/components/shared/PageLink";
import { useRouter } from "next/navigation";
import { useSelector } from "react-redux";
import AssignmentCard from "@/components/buyers/AssignmentCard";
import BuyerCampaignCard from "@/components/buyers/BuyerCampaignCard";
import BuyerInspectionsCard from "@/components/inspections/BuyerInspectionsCard";
import BuyerCard from "@/components/buyers/BuyerCard";
import BuyerSalesCard from "@/components/sales/BuyerSalesCard";
import BuyerTimeline from "@/components/buyers/BuyerTimeline";
import DetailsCard from "@/components/buyers/DetailsCard";
import MessageCard from "@/components/buyers/MessageCard";
import NextActionCard from "@/components/buyers/NextActionCard";
import StageBadge from "@/components/buyers/StageBadge";
import StageCard from "@/components/buyers/StageCard";
import BuyerReceiptCard from "@/components/payments/BuyerReceiptCard";
import BuyerChatCard from "@/components/chatImports/BuyerChatCard";
import OptedOutBanner from "@/components/chatImports/OptedOutBanner";
import ReceiptWarnings from "@/components/issuedReceipts/LazyReceiptWarnings";
import SwitchesCard from "@/components/buyers/SwitchesCard";
import Button from "@/components/shared/Button";
import ButtonLink from "@/components/shared/ButtonLink";
import FormError from "@/components/shared/FormError";
import Fab from "@/components/shell/Fab";
import { BuyerPageSkeleton } from "@/components/shell/PageSkeletons";
import { useBuyer } from "@/hooks/useBuyer";
import { useHydrated } from "@/hooks/useHydrated";
import { useClearOnHide, useServerData } from "@/hooks/useServerData";
import { useHttp } from "@/hooks/useHttp";
import { ROUTES } from "@/constants/auth";
import { ESTATE_API } from "@/constants/estate";
import { buyerApi, buyerEditPage, buyerStatementPage } from "@/constants/buyer";
import { removeDetailsPage } from "@/constants/removal";
import { newSalePage } from "@/constants/sale";
import { campaignApi } from "@/constants/campaign";
import { SALE_STAGES, buyersContent } from "@/resources/buyers";
import { removalsCardContent } from "@/resources/removalsCard";
import { salesCardContent } from "@/resources/salesCard";
import { RootState } from "@/store/redux";
import { BuyerPageData, PublicBuyer } from "@/types/buyer";
import { ServerScreenProps } from "@/types/serverData";
import { PublicEstate } from "@/types/estate";
import { PublicCampaign } from "@/types/campaign";
import { phoneDigits } from "@/utils/format";
import PhoneText from "@/components/shared/PhoneText";
import { ButtonVariant, HttpMethod, IconName, Role } from "@/utils/enum";

// /buyers/[id]: one buyer on a phone. Call and WhatsApp first, then the
// stage, the next action, who has them, the two switches, the details and
// the timeline. Every save returns the buyer and refreshes the timeline.
// Doc 10 §8: the web server usually read the whole page already (`initial`),
// for the first paint only; each card gets its part for its first render.
// `pending`: the server's answer is still on its way.
const campaignLabel = (campaign: PublicCampaign) => `${campaign.name} (${campaign.refCode})`;

export default function BuyerDetail({ initial, pending }: ServerScreenProps<[BuyerPageData]>) {
  const router = useRouter();
  const isOwner = useSelector((state: RootState) => state.auth.user?.role) === Role.OwnerAdmin;
  const server = useServerData(initial);
  // The server's answers for the cards' first render; gone once hidden, so
  // coming back reads everything in the browser as before.
  const [first, setFirst] = useState(server.first?.[0] ?? null);
  const { buyer, setBuyer, error, refresh, toTell } = useBuyer(first?.buyer, server.takeServer, pending, first?.receiptsToTell);
  useClearOnHide(() => {
    setBuyer(null);
    setFirst(null);
  });
  // Doc 10 §8: the page can be on screen before the scripts run; every
  // control on it waits for them (a fieldset disables them all).
  const hydrated = useHydrated();
  const remove = useHttp();
  const { sendHttpRequest: sendEstatesRequest } = useHttp();
  const [version, setVersion] = useState(0);
  const [estateNames, setEstateNames] = useState<Map<string, string>>(() => new Map((first?.estates ?? []).map((estate) => [estate.id, estate.name])));
  const { sendHttpRequest: sendCampaignRequest } = useHttp();
  const [campaignName, setCampaignName] = useState<string | undefined>(first?.campaign ? campaignLabel(first.campaign) : undefined);
  const estatesFromServer = useRef(Boolean(first?.estates));
  const campaignFromServer = useRef(Boolean(first?.campaign));

  const hasEstates = Boolean(buyer?.interests.estateIds.length);
  useEffect(() => {
    if (!hasEstates) return;
    if (estatesFromServer.current) {
      estatesFromServer.current = false;
      return;
    }
    sendEstatesRequest({
      requestConfig: { url: ESTATE_API.ESTATES, method: HttpMethod.Get },
      successRes: (res) => setEstateNames(new Map((res.data.data.estates as PublicEstate[]).map((estate) => [estate.id, estate.name]))),
    });
  }, [sendEstatesRequest, hasEstates]);

  const campaignId = buyer?.campaignId;
  useEffect(() => {
    if (!campaignId) return;
    if (campaignFromServer.current) {
      campaignFromServer.current = false;
      return;
    }
    sendCampaignRequest({
      requestConfig: { url: campaignApi(campaignId), method: HttpMethod.Get },
      successRes: (res) => {
        setCampaignName(campaignLabel(res.data.data.campaign as PublicCampaign));
      },
      // A removed campaign: the buyer's page shows without it.
      errorRes: () => false,
    });
  }, [sendCampaignRequest, campaignId]);

  // A message logged or taken back moved the last contact and the follow-up.
  const reread = useCallback(() => {
    void refresh();
    setVersion((current) => current + 1);
  }, [refresh]);

  if (!buyer) return error ? <FormError message={error} /> : <BuyerPageSkeleton label={buyersContent.loadingBuyer} />;

  const changed = (next: PublicBuyer) => {
    setBuyer(next);
    setVersion((current) => current + 1);
  };

  // Part B: shown at once while the server saves it (a stage move, a switch).
  const preview = (next: PublicBuyer) => setBuyer(next);

  // A note or call was added: the timeline reloads; a call may move "last contact".
  const logged = (next?: PublicBuyer) => {
    if (next) setBuyer(next);
    setVersion((current) => current + 1);
  };

  const removeBuyer = () => {
    if (!window.confirm(buyersContent.confirmRemove(buyer.name))) return;
    remove.sendHttpRequest({
      requestConfig: { url: buyerApi(buyer.id), method: HttpMethod.Delete },
      successRes: () => router.push(ROUTES.BUYERS),
    });
  };

  const digits = buyer.phoneE164 ? phoneDigits(buyer.phoneE164) : "";
  // A buyer with an active sale is always in a sale stage (Q32), so a buyer
  // outside them has none: the Owner/Admin's main action is Record a sale.
  const canRecordSale = isOwner && !SALE_STAGES.includes(buyer.stage);

  return (
    <div data-ui-m>
      <Link href={ROUTES.BUYERS} className="mb-2 inline-flex min-h-12 items-center text-c14 font-inter-600 text-c1a5c48 underline underline-offset-4">
        {buyersContent.back}
      </Link>
      <header className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-c24 font-inter-700 tracking-tight wrap-break-word text-c0f172a">{buyer.name}</h1>
            <StageBadge stage={buyer.stage} />
          </div>
          {buyer.phoneE164 && <p className="mt-1 text-c16 tabular-nums text-c334155"><PhoneText e164={buyer.phoneE164} /></p>}
        </div>
        <div className="grid shrink-0 grid-cols-3 gap-2 sm:flex">
          {/* Asked not to be contacted: the number stays, the links go (15 §5.1). */}
          {buyer.phoneE164 && !buyer.optedOut && (
            <>
              <ButtonLink href={`tel:${buyer.phoneE164}`} external>{buyersContent.call}</ButtonLink>
              <ButtonLink href={`https://wa.me/${digits}`} external variant={ButtonVariant.Secondary}>
                {buyersContent.whatsapp}
              </ButtonLink>
            </>
          )}
          <ButtonLink href={buyerEditPage(buyer.id)} variant={ButtonVariant.Secondary}>
            {buyersContent.edit}
          </ButtonLink>
          {/* UI-M: the main action, in the header from 640 px (a FAB on phones). */}
          {canRecordSale && (
            <ButtonLink href={newSalePage(buyer.id)} className="hidden sm:inline-flex">
              {salesCardContent.recordSale}
            </ButtonLink>
          )}
        </div>
      </header>
      <fieldset disabled={!hydrated} className="contents">
      <div className="flex flex-col gap-4">
        <FormError message={remove.error} />
        {toTell.length > 0 && <ReceiptWarnings receipts={toTell} />}
        <OptedOutBanner buyer={buyer} onChange={changed} />
        <StageCard buyer={buyer} onChange={changed} onPreview={preview} />
        <BuyerSalesCard buyerId={buyer.id} version={version} offerRecordSale={!canRecordSale} initial={first?.sales} initialMarket={first?.market} />
        <Link href={buyerStatementPage(buyer.id)} className="inline-flex min-h-12 items-center self-start text-c14 font-inter-600 text-c1a5c48 underline underline-offset-4">
          {buyersContent.statement}
        </Link>
        <BuyerReceiptCard buyerId={buyer.id} />
        <BuyerChatCard buyerId={buyer.id} summary={buyer.aiSummary} />
        {!buyer.optedOut && <MessageCard buyer={buyer} onLogged={reread} />}
        <NextActionCard buyer={buyer} onChange={changed} />
        <BuyerInspectionsCard buyer={buyer} onChange={logged} initial={first?.inspections} />
        {isOwner ? (
          <AssignmentCard buyer={buyer} onChange={changed} initialTeam={first?.team} />
        ) : (
          <BuyerCard id="buyer-assignment" title={buyersContent.assignmentTitle}>
            <p className="text-c16 text-c334155">{buyersContent.assignedToYou}</p>
          </BuyerCard>
        )}
        <SwitchesCard buyer={buyer} onChange={changed} onPreview={preview} />
        <BuyerCampaignCard buyer={buyer} campaignName={campaignName} onChange={changed} />
        <DetailsCard buyer={buyer} estateNames={estateNames} />
        <BuyerTimeline buyerId={buyer.id} version={version} onLogged={logged} onUndone={reread} initial={first?.timeline} />
        {isOwner && (
          <BuyerCard id="buyer-remove" title={removalsCardContent.sectionTitle}>
            <p className="text-c14 text-c334155">{removalsCardContent.hideHint}</p>
            <Button variant={ButtonVariant.Danger} className="self-start" isLoading={remove.isLoading} onClick={removeBuyer}>
              {buyersContent.remove}
            </Button>
            <p className="border-t border-cf1f5f9 pt-4 text-c14 text-c334155">{removalsCardContent.forGoodHint}</p>
            <Link href={removeDetailsPage(buyer.id)} className="inline-flex min-h-12 items-center self-start text-c14 font-inter-600 text-cb42318 underline underline-offset-4">
              {removalsCardContent.forGood}
            </Link>
          </BuyerCard>
        )}
      </div>
      </fieldset>
      {canRecordSale && <Fab href={newSalePage(buyer.id)} label={salesCardContent.recordSale} icon={IconName.Money} />}
    </div>
  );
}
