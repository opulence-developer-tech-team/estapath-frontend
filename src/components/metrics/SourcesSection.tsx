"use client";

import Link from "@/components/shared/PageLink";
import { useSelector } from "react-redux";
import Meanings from "@/components/metrics/Meanings";
import SideBySide, { Unknown, Written } from "@/components/metrics/SideBySide";
import ButtonLink from "@/components/shared/ButtonLink";
import { ROUTES } from "@/constants/auth";
import { campaignEditPage, campaignPage } from "@/constants/campaign";
import { PLATFORM_LABELS } from "@/resources/campaigns";
import { countOf, METRICS, metricsContent, SOURCE_NAMES } from "@/resources/metrics";
import { RootState } from "@/store/redux";
import { CampaignCost, CampaignName, SideColumn, SideRow, SourceFigures, SourcesSectionProps } from "@/types/metrics";
import { ButtonVariant, FigureUnit, MetricKey } from "@/utils/enum";
import { writeFigure } from "@/utils/metrics";

const COLUMNS: [MetricKey, keyof SourceFigures, FigureUnit?][] = [
  [MetricKey.Enquiries, "enquiries"],
  [MetricKey.Qualified, "qualified"],
  [MetricKey.InspectionsCompleted, "completed"],
  [MetricKey.Purchases, "purchases"],
  [MetricKey.SalesValue, "valueMinor", FigureUnit.Money],
  [MetricKey.Collected, "collectedMinor", FigureUnit.Money],
];
const HEADING = "text-c18 font-inter-700 text-c0f172a";
const NOTE = "text-c14 text-c5b6b80";

// Where buyers came from, by campaign, and what a campaign's leads cost
// (16 §7.1, §7.2). Each table adds up to its first row.
export default function SourcesSection({ data }: SourcesSectionProps) {
  const locale = useSelector((state: RootState) => state.auth.organization?.locale);
  const write = (value: number, unit = FigureUnit.Count) => <Written>{writeFigure(value, unit, data.currency, locale)}</Written>;
  const columns = COLUMNS.map(([metric, field, unit]): SideColumn<SourceFigures> => ({ label: METRICS[metric].label, short: METRICS[metric].short, cell: (figures) => write(figures[field], unit) }));
  const everything: SideRow<SourceFigures> = { key: "everything", name: metricsContent.everythingRow, isTotal: true, data: data.everything };
  const named = (campaign: CampaignName) => ({
    key: campaign.id,
    name: campaign.name,
    note: campaign.isRemoved ? metricsContent.removedCampaign : PLATFORM_LABELS[campaign.platform],
    href: campaign.isRemoved ? undefined : campaignPage(campaign.id),
  });

  // The cost, and how many it was divided by.
  const perOne = (label: string, value: keyof Pick<CampaignCost, "perEnquiryMinor" | "perInspectionMinor" | "perSaleMinor">, countOfCost: (cost: CampaignCost) => number, noun: [string, string], none: string): SideColumn<CampaignCost> => ({
    label,
    cell: (cost) => {
      const count = countOfCost(cost);
      if (count === 0) return <Unknown>{none}</Unknown>;
      return (
        <>
          {cost[value] !== undefined && write(cost[value], FigureUnit.Money)}
          <span className={`block font-inter-500 ${NOTE}`}>{countOf(count, ...noun)}</span>
        </>
      );
    },
  });
  const costColumns: SideColumn<CampaignCost>[] = [
    {
      label: metricsContent.spent,
      cell: (cost) =>
        cost.spentMinor !== undefined ? (
          write(cost.spentMinor, FigureUnit.Money)
        ) : cost.isRemoved ? (
          <Unknown>{metricsContent.noSpend}</Unknown>
        ) : (
          <Link href={campaignEditPage(cost.id)} aria-label={metricsContent.addSpendTo(cost.name)} className="inline-flex min-h-12 items-center font-inter-600 text-c1a5c48 underline underline-offset-4">
            {metricsContent.addSpend}
          </Link>
        ),
    },
    perOne(metricsContent.perEnquiry, "perEnquiryMinor", (cost) => cost.enquiries, ["enquiry", "enquiries"], metricsContent.noEnquiries),
    perOne(metricsContent.perInspection, "perInspectionMinor", (cost) => cost.completed, ["inspection", "inspections"], metricsContent.noInspections),
    perOne(metricsContent.perSale, "perSaleMinor", (cost) => cost.sales, ["sale", "sales"], metricsContent.noSales),
  ];

  return (
    <div className="flex flex-col gap-8">
      <section aria-labelledby="by-source" className="flex flex-col gap-4">
        <div>
          <h2 id="by-source" className={HEADING}>
            {metricsContent.bySource}
          </h2>
          <p className={NOTE}>{metricsContent.bySourceNote}</p>
        </div>
        <SideBySide
          label={metricsContent.bySource}
          first={metricsContent.sourceColumn}
          rows={[everything, ...data.sources.map((row) => ({ key: row.source, name: SOURCE_NAMES[row.source], data: row }))]}
          groups={[{ caption: metricsContent.bySource, columns }]}
        />
      </section>

      {data.campaigns.length > 0 && (
        <section aria-labelledby="by-campaign" className="flex flex-col gap-4">
          <h2 id="by-campaign" className={HEADING}>
            {metricsContent.byCampaign}
          </h2>
          <SideBySide
            label={metricsContent.byCampaign}
            first={metricsContent.campaignColumn}
            rows={[everything, ...data.campaigns.map((row) => ({ ...named(row), data: row })), { key: "none", name: metricsContent.noCampaignRow, data: data.noCampaign }]}
            groups={[{ caption: metricsContent.byCampaign, columns }]}
          />
        </section>
      )}

      <section aria-labelledby="campaign-costs" className="flex flex-col gap-4">
        <div>
          <h2 id="campaign-costs" className={HEADING}>
            {metricsContent.costs}
          </h2>
          <p className={NOTE}>{metricsContent.costsNote}</p>
        </div>
        {data.costs.length === 0 ? (
          <div className="flex flex-col items-start gap-3 rounded-c12 border border-dashed border-c7c8ba1 bg-cffffff p-6">
            <p className="text-c16 text-c5b6b80">{metricsContent.noCampaigns}</p>
            <ButtonLink href={ROUTES.CAMPAIGNS} variant={ButtonVariant.Secondary}>
              {metricsContent.seeCampaigns}
            </ButtonLink>
          </div>
        ) : (
          <SideBySide
            label={metricsContent.costs}
            first={metricsContent.campaignColumn}
            rows={data.costs.map((cost) => ({ ...named(cost), data: cost }))}
            groups={[{ caption: metricsContent.costs, columns: costColumns }]}
          />
        )}
      </section>
      <Meanings metrics={COLUMNS.map(([metric]) => metric)} />
    </div>
  );
}
