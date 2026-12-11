import StatusBadge from "@/components/shared/StatusBadge";
import { houseSummary } from "@/utils/house";
import VisitBeacon from "@/components/estatePage/VisitBeacon";
import PagePhoto from "@/components/estatePage/PagePhoto";
import GalleryDots from "@/components/estatePage/GalleryDots";
import { pagePhotoUrl, pageVisitUrl, pageWhatsAppUrl } from "@/lib/estatePage";
import { publicPageContent } from "@/resources/estatePage";
import { FEE_TIMING_LABELS, INFRASTRUCTURE_STATUS_LABELS, PHOTO_KIND_LABELS, TITLE_STATUS_LABELS, VIDEO_HOST_LABELS, WEEKDAY_LABELS } from "@/resources/propertyInfo";
import { UNIT_TYPE_LABELS } from "@/resources/units";
import { PublicEstatePageProps } from "@/types/estate";
import { formatMoney } from "@/utils/money";
import { cn } from "@/lib/utils";
import { placeLine } from "@/utils/format";
import { BadgeTone, InfrastructureStatus, PhotoSize, TitleDocumentStatus } from "@/utils/enum";

const TITLE_TONES: Record<TitleDocumentStatus, BadgeTone> = {
  [TitleDocumentStatus.Obtained]: BadgeTone.Good,
  [TitleDocumentStatus.InProgress]: BadgeTone.Pending,
  [TitleDocumentStatus.NotStarted]: BadgeTone.Neutral,
};

const INFRA_TONES: Record<InfrastructureStatus, BadgeTone> = {
  [InfrastructureStatus.Done]: BadgeTone.Good,
  [InfrastructureStatus.InProgress]: BadgeTone.Pending,
  [InfrastructureStatus.Planned]: BadgeTone.Neutral,
};

// Phone-sized first; the full size where the screen is wide.
const SIZES = "(min-width: 768px) 720px, 100vw";

function Section({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  return (
    <section aria-labelledby={id} className="border-t border-ce2e8f0 px-4 py-5 sm:px-0">
      <h2 id={id} className="mb-3 text-c18 font-inter-700 text-c0f172a">
        {title}
      </h2>
      {children}
    </section>
  );
}

/**
 * The page a buyer opens from a shared link (10 December): rendered on the
 * server from approved information only, so it shows at once on a slow
 * connection; the cover loads first, every other photo only when scrolled
 * to. Its only script counts the visit. Text from the developer is shown as
 * text (React escapes it), never as markup.
 */
export default function PublicEstatePage({ page, source }: PublicEstatePageProps) {
  const { locale } = page;
  const money = (minor: number, currency: string) => formatMoney(minor, currency, locale);
  const date = (value: string) => new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeZone: "UTC" }).format(new Date(value));
  const place = placeLine(page.location);
  const [cover, ...photos] = page.photos;
  const whatsapp = page.hasWhatsApp ? pageWhatsAppUrl(page.slug, source) : null;
  const inspection = page.inspection;
  const hasInspection = inspection.days.length > 0 || Boolean(inspection.times) || Boolean(inspection.meetingPoint) || inspection.videoAvailable;
  const photo = (id: string, size: PhotoSize) => pagePhotoUrl(page.slug, id, size);

  const whatsappButton = (className: string) =>
    whatsapp && (
      <a href={whatsapp} rel="nofollow" className={cn("inline-flex min-h-12 items-center justify-center gap-2 rounded-c12 bg-c1a5c48 px-5 text-c16 font-inter-700 text-cffffff shadow-raised hover:bg-c134636", className)}>
        {publicPageContent.whatsapp}
      </a>
    );

  return (
    <div className="min-h-dvh bg-cf8fafc pb-24 sm:pb-10">
      <VisitBeacon url={pageVisitUrl(page.slug)} source={source} />
      <header className="border-b border-ce2e8f0 bg-cffffff">
        <p className="mx-auto max-w-3xl px-4 py-3 text-c14 font-inter-600 text-c334155">{publicPageContent.from(page.company.name)}</p>
      </header>

      <main className="mx-auto max-w-3xl bg-cffffff sm:my-6 sm:rounded-c16 sm:border sm:border-ce2e8f0 sm:px-8 sm:pb-4 sm:shadow-card">
        {cover && (
          <figure className="sm:pt-6">
            <a href={photo(cover.id, PhotoSize.Full)} aria-label={publicPageContent.openPhoto(1)}>
              <PagePhoto
                src={photo(cover.id, PhotoSize.Phone)}
                srcSet={`${photo(cover.id, PhotoSize.Phone)} 800w, ${photo(cover.id, PhotoSize.Full)} 1920w`}
                sizes={SIZES}
                width={cover.width}
                height={cover.height}
                alt={publicPageContent.photoAlt(page.name, 1, cover.caption)}
                preview={cover.preview}
                priority
                className="sm:rounded-c12"
              />
            </a>
            {cover.caption && <figcaption className="px-4 pt-2 text-c14 text-c5b6b80 sm:px-0">{cover.caption}</figcaption>}
          </figure>
        )}

        <div className="flex flex-col gap-3 px-4 py-5 sm:px-0">
          <h1 className="text-c30 font-inter-700 tracking-tight wrap-break-word text-c0f172a">{page.name}</h1>
          {place && <p className="text-c16 text-c5b6b80">{place}</p>}
          {page.availableUnits.length > 0 && (
            <div>
              <p className="sr-only">{publicPageContent.unitsTitle}</p>
              <ul className="flex flex-wrap gap-2" aria-label={publicPageContent.unitsTitle}>
                {page.availableUnits.map((unit) => (
                  <li key={`${unit.unitType}-${unit.size}`} className="rounded-c20 bg-ce6f0ec px-3 py-1 text-c14 font-inter-600 tabular-nums text-c134636">
                    {publicPageContent.units(unit.count, UNIT_TYPE_LABELS[unit.unitType], unit.size)}
                  </li>
                ))}
              </ul>
            </div>
          )}
          {whatsappButton("mt-2 hidden sm:inline-flex sm:self-start")}
          {whatsapp && <p className="hidden text-c14 text-c5b6b80 sm:block">{publicPageContent.whatsappHint(page.company.name)}</p>}
        </div>

        {page.prices.length > 0 && (
          <Section id="prices" title={publicPageContent.pricesTitle}>
            <ul className="flex flex-col gap-2">
              {page.prices.map((line, index) => (
                <li key={index} className="flex flex-wrap items-baseline justify-between gap-x-3 text-c16">
                  <span className="text-c334155">
                    {UNIT_TYPE_LABELS[line.unitType]}
                    {line.sizeLabel && ` · ${line.sizeLabel}`}
                    {line.house && <span className="block text-c14 text-c334155">{houseSummary(line.house, locale)}</span>}
                    {line.note && <span className="block text-c14 text-c5b6b80">{line.note}</span>}
                  </span>
                  <span className="font-inter-700 whitespace-nowrap tabular-nums text-c0f172a">{money(line.priceMinor, line.currency)}</span>
                </li>
              ))}
            </ul>
          </Section>
        )}

        {page.paymentPlans.length > 0 && (
          <Section id="plans" title={publicPageContent.plansTitle}>
            <ul className="flex list-disc flex-col gap-1 pl-5 text-c16 text-c334155">
              {page.paymentPlans.map((plan, index) => (
                <li key={index}>{plan}</li>
              ))}
            </ul>
          </Section>
        )}

        {page.offers.length > 0 && (
          <Section id="offers" title={publicPageContent.offersTitle}>
            <ul className="flex flex-col gap-1 text-c16 text-c334155">
              {page.offers.map((offer, index) => (
                <li key={index}>
                  {offer.description}
                  {offer.validUntil && <span className="text-c5b6b80"> ({publicPageContent.until(date(offer.validUntil))})</span>}
                </li>
              ))}
            </ul>
          </Section>
        )}

        {page.included.length > 0 && (
          <Section id="included" title={publicPageContent.includedTitle}>
            <ul className="flex list-disc flex-col gap-1 pl-5 text-c16 text-c334155">
              {page.included.map((item, index) => (
                <li key={index}>{item}</li>
              ))}
            </ul>
          </Section>
        )}

        {(page.extraFees.length > 0 || page.noExtraFees) && (
          <Section id="fees" title={publicPageContent.feesTitle}>
            {page.noExtraFees ? (
              <p className="text-c16 text-c334155">{publicPageContent.noFees}</p>
            ) : (
              <ul className="flex flex-col gap-2">
                {page.extraFees.map((fee, index) => (
                  <li key={index} className="flex flex-wrap items-baseline justify-between gap-x-3 text-c16">
                    <span className="text-c334155">
                      {fee.name} · {FEE_TIMING_LABELS[fee.whenPaid].toLowerCase()}
                      {fee.note && <span className="block text-c14 text-c5b6b80">{fee.note}</span>}
                    </span>
                    <span className="font-inter-700 whitespace-nowrap tabular-nums text-c0f172a">{money(fee.amountMinor, fee.currency)}</span>
                  </li>
                ))}
              </ul>
            )}
          </Section>
        )}

        {page.titleDocuments.length > 0 && (
          <Section id="title" title={publicPageContent.titleTitle}>
            <ul className="flex flex-col gap-2">
              {page.titleDocuments.map((document, index) => (
                <li key={index} className="flex flex-wrap items-center justify-between gap-2 text-c16 text-c334155">
                  <span>
                    {document.label}
                    {document.note && <span className="block text-c14 text-c5b6b80">{document.note}</span>}
                  </span>
                  <StatusBadge label={TITLE_STATUS_LABELS[document.status]} tone={TITLE_TONES[document.status]} />
                </li>
              ))}
            </ul>
          </Section>
        )}

        {page.infrastructure.length > 0 && (
          <Section id="infrastructure" title={publicPageContent.infrastructureTitle}>
            <ul className="flex flex-col gap-2">
              {page.infrastructure.map((line, index) => (
                <li key={index} className="flex flex-wrap items-center justify-between gap-2 text-c16 text-c334155">
                  <span>
                    {line.item}
                    {line.note && <span className="block text-c14 text-c5b6b80">{line.note}</span>}
                  </span>
                  <StatusBadge label={INFRASTRUCTURE_STATUS_LABELS[line.status]} tone={INFRA_TONES[line.status]} />
                </li>
              ))}
            </ul>
          </Section>
        )}

        {hasInspection && (
          <Section id="inspection" title={publicPageContent.inspectionTitle}>
            <div className="flex flex-col gap-1 text-c16 text-c334155">
              {inspection.days.length > 0 && <p>{inspection.days.map((day) => WEEKDAY_LABELS[day]).join(", ")}</p>}
              {inspection.times && <p>{inspection.times}</p>}
              {inspection.meetingPoint && <p>{publicPageContent.meetAt(inspection.meetingPoint)}</p>}
              {inspection.videoAvailable && <p className="text-c5b6b80">{publicPageContent.inspectionVideo}</p>}
            </div>
          </Section>
        )}

        {photos.length > 0 && (
          <Section id="photos" title={publicPageContent.photosTitle}>
            {/* Phones: one row to swipe, the next photo peeking in, with dots.
                From 640 px: a grid (Part B). */}
            <ul id="estate-gallery" className="-mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto scroll-px-4 px-4 pb-1 sm:mx-0 sm:grid sm:grid-cols-3 sm:overflow-visible sm:px-0">
              {photos.map((item, index) => (
                <li key={item.id} className="w-[82%] shrink-0 snap-start sm:w-auto">
                  <figure className="flex flex-col gap-1">
                    <a href={photo(item.id, PhotoSize.Full)} aria-label={publicPageContent.openPhoto(index + 2)}>
                      <PagePhoto
                        src={photo(item.id, PhotoSize.Phone)}
                        width={item.width}
                        height={item.height}
                        alt={publicPageContent.photoAlt(page.name, index + 2, item.caption)}
                        preview={item.preview}
                        className="rounded-c10"
                      />
                    </a>
                    <figcaption className="text-c14 wrap-break-word text-c5b6b80">{item.caption || PHOTO_KIND_LABELS[item.kind]}</figcaption>
                  </figure>
                </li>
              ))}
            </ul>
            <GalleryDots listId="estate-gallery" count={photos.length} />
          </Section>
        )}

        {page.videos.length > 0 && (
          <Section id="videos" title={publicPageContent.videosTitle}>
            <ul className="flex flex-col gap-2">
              {page.videos.map((video, index) => (
                <li key={index}>
                  <a
                    href={video.url}
                    target="_blank"
                    rel="noopener noreferrer nofollow"
                    className="flex min-h-12 flex-col justify-center rounded-c12 border border-ce2e8f0 px-4 py-2 hover:border-c1a5c48"
                  >
                    <span className="text-c16 font-inter-600 wrap-break-word text-c1a5c48 underline underline-offset-4">{video.title}</span>
                    <span className="text-c14 text-c5b6b80">{publicPageContent.openVideo(VIDEO_HOST_LABELS[video.host])}</span>
                  </a>
                </li>
              ))}
            </ul>
          </Section>
        )}

        {(page.directions || page.location.address || page.location.mapUrl) && (
          <Section id="location" title={publicPageContent.locationTitle}>
            {page.location.address && <p className="text-c16 wrap-break-word text-c334155">{page.location.address}</p>}
            {page.directions && <p className="mt-1 text-c16 whitespace-pre-line wrap-break-word text-c334155">{page.directions}</p>}
            {page.location.mapUrl && (
              <a href={page.location.mapUrl} target="_blank" rel="noopener noreferrer nofollow" className="mt-2 inline-flex min-h-11 items-center text-c16 font-inter-600 text-c1a5c48 underline underline-offset-4">
                {publicPageContent.openMap}
              </a>
            )}
          </Section>
        )}

        {page.faqs.length > 0 && (
          <Section id="faqs" title={publicPageContent.faqsTitle}>
            <dl className="flex flex-col gap-3 text-c16">
              {page.faqs.map((faq, index) => (
                <div key={index}>
                  <dt className="font-inter-600 text-c0f172a">{faq.question}</dt>
                  <dd className="mt-0.5 whitespace-pre-line text-c334155">{faq.answer}</dd>
                </div>
              ))}
            </dl>
          </Section>
        )}

        <footer className="border-t border-ce2e8f0 px-4 py-5 text-c14 text-c5b6b80 sm:px-0">
          <p>{publicPageContent.updated(date(page.approvedAt))}</p>
          <p>{publicPageContent.poweredBy}</p>
        </footer>
      </main>

      {whatsapp && (
        <div data-testid="whatsapp-bar" className="fixed inset-x-0 bottom-0 border-t border-ce2e8f0 bg-cffffff px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:hidden">
          {whatsappButton("w-full")}
        </div>
      )}
    </div>
  );
}
