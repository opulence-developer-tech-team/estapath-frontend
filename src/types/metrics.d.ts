import { ServerScreenProps } from "@/types/serverData";
import { BuyerStage, ComparisonBasis, FigureUnit, MetricKey, PerformanceSection, RateStep } from "@/utils/enum";

export interface MetricFilters {
  from?: string;
  to?: string;
  person?: string;
}

// Mirrors estapath-backend/src/metrics/interface.ts.
export interface Figure {
  value: number | null;
  earlier?: number;
  difference?: number;
}

export interface MetricPeriod {
  from: string;
  to: string;
  today: string;
  comparison: { from: string; to: string; basis: ComparisonBasis };
  person?: { id: string; name: string; hasAccess: boolean };
}

export interface MetricRate {
  step: RateStep;
  count: number;
  of: number;
  per100?: number;
}

export interface SalesMetrics {
  period: MetricPeriod;
  currency: string;
  figures: Record<MetricKey, Figure>;
  bookedThenCancelled: number;
  cancelledValueMinor: number;
  rates: MetricRate[];
  importedPurchases: number;
  firstContact: { average: Figure; median: Figure; timed: number };
  now: { at: string; overdueFollowUps: number };
}

export interface CollectionsMetrics {
  period: MetricPeriod;
  currency: string;
  figures: Record<MetricKey, Figure>;
  collectedCount: number;
  asOf: string;
  coveredMinor: number;
  coveredSales: number;
  reminders: { stillOpen: number; isCompared: boolean };
  now: { at: string; waitingMinor: number; waitingCount: number };
}

export interface MetricRow {
  isAnotherRep?: true;
  buyer?: { id: string; name: string; phoneE164?: string; stage: BuyerStage; isRemoved?: true };
  sale?: { id: string; unitLabel: string; estateName: string };
  inspectionId?: string;
  paymentId?: string;
  amountMinor?: number;
  at?: string;
  date?: string;
  isCancelled?: boolean;
}

export interface MetricRows {
  metric: MetricKey;
  period: { from: string; to: string };
  currency: string;
  count: number;
  totalMinor?: number;
  rows: MetricRow[];
  nextPage: number | null;
}

export type SectionData = SalesMetrics | CollectionsMetrics;

export interface PerformanceScreenProps extends ServerScreenProps<[SectionData]> {
  section: PerformanceSection;
  filters: MetricFilters;
}

export interface MetricListProps extends ServerScreenProps<[MetricRows]> {
  metric?: MetricKey;
  filters: MetricFilters;
}

export interface PeriodPickerProps {
  section: PerformanceSection;
  filters: MetricFilters;
  period?: MetricPeriod;
}

export interface SalesSectionProps {
  data: SalesMetrics;
  filters: MetricFilters;
}

export interface CollectionsSectionProps {
  data: CollectionsMetrics;
  filters: MetricFilters;
}

export interface MetricCardProps {
  metric: MetricKey;
  figure: Figure;
  // The earlier period's short name: "June", "1–20 July".
  earlierName: string;
  currency: string;
  unit?: FigureUnit;
  // The list behind it; none when there is nothing to open.
  href?: string;
  // Uses the grid's full width: large amounts.
  wide?: boolean;
  children?: React.ReactNode;
}

export interface ChangeProps {
  metric: MetricKey;
  figure: Figure;
  unit: FigureUnit;
  earlierName: string;
  currency: string;
}

export interface SectionTabsProps {
  sections: PerformanceSection[];
  section: PerformanceSection;
  filters: MetricFilters;
}

export interface DefinitionProps {
  metric: MetricKey;
}

export interface MetricWords {
  label: string;
  // Under the list's title and in the definition: what one row is.
  definition: string[];
}
