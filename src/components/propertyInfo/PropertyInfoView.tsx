import StatusBadge from "@/components/shared/StatusBadge";
import { houseSummary } from "@/utils/house";
import EstatePhotoImage from "@/components/propertyInfo/EstatePhotoImage";
import { UNIT_TYPE_LABELS } from "@/resources/units";
import {
  editorContent,
  FEE_TIMING_LABELS,
  INFRASTRUCTURE_STATUS_LABELS,
  PHOTO_KIND_LABELS,
  VIDEO_HOST_LABELS,
  propertyInfoContent,
  SECTION_LABELS,
  TITLE_STATUS_LABELS,
  WEEKDAY_LABELS,
} from "@/resources/propertyInfo";
import { PropertyInfoSection, PropertyInfoViewProps } from "@/types/propertyInfo";
import { formatMoney } from "@/utils/money";
import { isEmptyContent } from "@/utils/propertyInfo";
import { BadgeTone, InfrastructureStatus, TitleDocumentStatus } from "@/utils/enum";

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

// Property information as buyers would be told it, section by section.
// Empty sections are left out; changed ones are marked on the approve view.
export default function PropertyInfoView({ content, market, plans, changed = [] }: PropertyInfoViewProps) {
  if (isEmptyContent(content)) return <p className="text-c16 text-c5b6b80">{propertyInfoContent.nothingWritten}</p>;

  const locale = market.locale;
  const documentLabel = (code: string) => market.titleDocuments.find((document) => document.code === code)?.label ?? code;
  const planName = (id: string) => plans.find((plan) => plan.id === id)?.name;
  const date = (value: string) => new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeZone: "UTC" }).format(new Date(value));

  const section = (key: PropertyInfoSection, shown: boolean, body: React.ReactNode) =>
    shown && (
      <section key={key} aria-labelledby={`info-${key}`} className="border-t border-cf1f5f9 pt-4 first:border-t-0 first:pt-0">
        <div className="mb-2 flex flex-wrap items-center gap-2">
          <h3 id={`info-${key}`} className="text-c16 font-inter-700 text-c0f172a">
            {SECTION_LABELS[key]}
          </h3>
          {changed.includes(key) && <StatusBadge label={propertyInfoContent.changedBadge} tone={BadgeTone.Pending} />}
        </div>
        {body}
      </section>
    );

  const { inspection } = content;

  return (
    <div className="flex flex-col gap-4">
      {section(
        "prices",
        content.prices.length > 0,
        <ul className="flex flex-col gap-2">
          {content.prices.map((line, index) => (
            <li key={index} className="flex flex-wrap items-baseline justify-between gap-x-3 text-c14">
              <span className="text-c334155">
                {UNIT_TYPE_LABELS[line.unitType]}
                {line.sizeLabel && ` · ${line.sizeLabel}`}
                {line.note && <span className="text-c5b6b80"> ({line.note})</span>}
                {line.house && <span className="block text-c5b6b80">{houseSummary(line.house, locale)}</span>}
              </span>
              <span className="font-inter-700 tabular-nums text-c0f172a">{formatMoney(line.priceMinor, line.currency, locale)}</span>
            </li>
          ))}
        </ul>
      )}
      {section(
        "paymentPlans",
        content.paymentPlans.length > 0,
        <ul className="flex flex-col gap-1 text-c14 text-c334155">
          {content.paymentPlans.map((line) => (
            <li key={line.paymentPlanId}>
              {planName(line.paymentPlanId) && <span className="font-inter-600 text-c0f172a">{planName(line.paymentPlanId)}: </span>}
              {line.summary}
            </li>
          ))}
        </ul>
      )}
      {section(
        "titleDocuments",
        content.titleDocuments.length > 0,
        <ul className="flex flex-col gap-2">
          {content.titleDocuments.map((line, index) => (
            <li key={index} className="flex flex-wrap items-center justify-between gap-2 text-c14 text-c334155">
              <span>
                {documentLabel(line.type)}
                {line.note && <span className="text-c5b6b80"> ({line.note})</span>}
              </span>
              <StatusBadge label={TITLE_STATUS_LABELS[line.status]} tone={TITLE_TONES[line.status]} />
            </li>
          ))}
        </ul>
      )}
      {section(
        "infrastructure",
        content.infrastructure.length > 0,
        <ul className="flex flex-col gap-2">
          {content.infrastructure.map((line, index) => (
            <li key={index} className="flex flex-wrap items-center justify-between gap-2 text-c14 text-c334155">
              <span>
                {line.item}
                {line.note && <span className="text-c5b6b80"> ({line.note})</span>}
              </span>
              <StatusBadge label={INFRASTRUCTURE_STATUS_LABELS[line.status]} tone={INFRA_TONES[line.status]} />
            </li>
          ))}
        </ul>
      )}
      {section(
        "inspection",
        inspection.days.length > 0 || Boolean(inspection.times) || Boolean(inspection.meetingPoint),
        <p className="text-c14 text-c334155">
          {[inspection.days.map((day) => WEEKDAY_LABELS[day]).join(", "), inspection.times, inspection.meetingPoint && `Meet at ${inspection.meetingPoint}`]
            .filter(Boolean)
            .join(" · ")}
          {inspection.videoAvailable && ". Video inspection available."}
        </p>
      )}
      {section(
        "included",
        Boolean(content.included?.length),
        <ul className="flex list-disc flex-col gap-1 pl-5 text-c14 text-c334155">
          {content.included?.map((item, index) => (
            <li key={index}>{item}</li>
          ))}
        </ul>
      )}
      {section(
        "extraFees",
        Boolean(content.extraFees?.length) || Boolean(content.noExtraFees),
        content.noExtraFees ? (
          <p className="text-c14 text-c334155">{editorContent.noExtraFees}</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {content.extraFees?.map((fee, index) => (
              <li key={index} className="flex flex-wrap items-baseline justify-between gap-x-3 text-c14">
                <span className="text-c334155">
                  {fee.name} · {FEE_TIMING_LABELS[fee.whenPaid].toLowerCase()}
                  {fee.note && <span className="text-c5b6b80"> ({fee.note})</span>}
                </span>
                <span className="font-inter-700 tabular-nums text-c0f172a">{formatMoney(fee.amountMinor, fee.currency, locale)}</span>
              </li>
            ))}
          </ul>
        )
      )}
      {section(
        "approvedOffers",
        content.approvedOffers.length > 0,
        <ul className="flex flex-col gap-1 text-c14 text-c334155">
          {content.approvedOffers.map((line, index) => (
            <li key={index}>
              {line.code && <span className="font-inter-600 text-c0f172a">{line.code}: </span>}
              {line.description}
              {line.validUntil && <span className="text-c5b6b80"> (until {date(line.validUntil)})</span>}
            </li>
          ))}
        </ul>
      )}
      {section(
        "faqs",
        content.faqs.length > 0,
        <dl className="flex flex-col gap-3 text-c14">
          {content.faqs.map((line, index) => (
            <div key={index}>
              <dt className="font-inter-600 text-c0f172a">{line.question}</dt>
              <dd className="mt-0.5 whitespace-pre-line text-c334155">{line.answer || <span className="italic text-c5b6b80">{editorContent.noAnswerYet}</span>}</dd>
            </div>
          ))}
        </dl>
      )}
      {section("locationDescription", Boolean(content.locationDescription), <p className="whitespace-pre-line text-c14 text-c334155">{content.locationDescription}</p>)}
      {section(
        "photos",
        Boolean(content.photos?.length),
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {content.photos?.map((photo, index) => (
            <li key={photo.photoId} className="flex flex-col gap-1">
              <EstatePhotoImage id={photo.photoId} alt={editorContent.photoAlt(index + 1, photo.caption)} className="aspect-[4/3] w-full rounded-c10" />
              <p className="flex flex-wrap items-center gap-1 text-c12 text-c5b6b80">
                {index === 0 && <StatusBadge label={editorContent.cover} tone={BadgeTone.Good} />}
                {PHOTO_KIND_LABELS[photo.kind]}
              </p>
              {photo.caption && <p className="text-c14 wrap-break-word text-c334155">{photo.caption}</p>}
            </li>
          ))}
        </ul>
      )}
      {section(
        "videos",
        Boolean(content.videos?.length),
        <ul className="flex flex-col gap-1 text-c14">
          {content.videos?.map((video, index) => (
            <li key={index}>
              <a href={video.url} target="_blank" rel="noopener noreferrer nofollow" className="inline-flex min-h-11 items-center font-inter-600 break-all text-c1a5c48 underline underline-offset-4">
                {editorContent.openVideo(video.title, VIDEO_HOST_LABELS[video.host])}
              </a>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

