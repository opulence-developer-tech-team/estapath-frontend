import { cn } from "@/lib/utils";
import { tourPicture } from "@/resources/tour";
import { TourPictureProps } from "@/types/today";
import { formatMoney } from "@/utils/money";
import { TourCard } from "@/utils/enum";

const ROW = "flex items-center justify-between gap-3 border-t border-cf1f5f9 py-3 text-c16";
const SMALL = "text-c12 font-inter-600 text-c5b6b80";
const FAKE_BUTTON = "flex h-10 flex-1 items-center justify-center rounded-c10 border text-c14 font-inter-600";

// What the card is about, drawn small. Nothing in it can be pressed.
export default function TourPicture({ card, currency, locale }: TourPictureProps) {
  return (
    <div aria-hidden className="rounded-c12 border border-ce2e8f0 bg-cffffff px-4 pt-3 pb-1 text-c0f172a shadow-card select-none">
      {card === TourCard.Today && (
        <>
          <p className="pb-3 font-inter-700">{tourPicture.callBack}</p>
          <p className={ROW}>
            {tourPicture.firstBuyer} <span className={SMALL}>{tourPicture.call}</span>
          </p>
          <p className={ROW}>
            {tourPicture.secondBuyer} <span className={SMALL}>{tourPicture.message}</span>
          </p>
        </>
      )}
      {card === TourCard.Buyer && (
        <>
          <p className="pb-2 font-inter-700">{tourPicture.firstBuyer}</p>
          <p className="flex gap-3 pb-3">
            <span className={cn(FAKE_BUTTON, "border-c1a5c48 bg-c1a5c48 text-cffffff")}>{tourPicture.call}</span>
            <span className={cn(FAKE_BUTTON, "border-ccbd5e1")}>{tourPicture.whatsapp}</span>
          </p>
          <p className={ROW}>{tourPicture.visited}</p>
        </>
      )}
      {card === TourCard.Payment && (
        <>
          <p className="pb-2 font-inter-700">{tourPicture.recordPayment}</p>
          <p className="flex h-12 items-center rounded-c10 border border-c7c8ba1 px-4 text-c16 tabular-nums">{formatMoney(tourPicture.amountMinor, currency, locale)}</p>
          <p className={cn(SMALL, "py-3")}>{tourPicture.waiting}</p>
        </>
      )}
      {card === TourCard.Gate && (
        <>
          <p className="pb-3 font-inter-700">{tourPicture.groupDay}</p>
          <p className={ROW}>
            {tourPicture.firstGuest} <span className={SMALL}>{tourPicture.came}</span>
          </p>
          <p className={ROW}>
            {tourPicture.secondGuest} <span className={SMALL}>{tourPicture.tick}</span>
          </p>
        </>
      )}
    </div>
  );
}
