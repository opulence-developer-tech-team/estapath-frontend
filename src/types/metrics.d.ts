import { ServerScreenProps } from "@/types/serverData";
import { AiSuggestionKind, BaselineField, BuyerSource, BuyerStage, CampaignPlatform, ComparisonBasis, FigureUnit, MetricKey, PerformanceSection, RateStep } from "@/utils/enum";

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
  // A typed month beside part of one: shown, never compared.
  wholeMonth?: number;
}

export interface MetricPeriod {
  from: string;
  to: string;
  today: string;
  comparison: { from: string; to: string; basis: ComparisonBasis; baselineMonth?: string };
  person?: { id: string; name: string; hasAccess: boolean };
}

export interface MetricRate {
  step: RateStep;
  count: number;
  of: number;
  per100?: number;
}

// One bar of a chart. isSoFar: the month isn't over.
export interface MonthFigure {
  from: string;
  to: string;
  value: number;
  isSoFar?: true;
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
  now: { at: string; overdueFollowUps: number; typedFollowUps?: number };
  months: MonthFigure[];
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
  months: MonthFigure[];
}

export interface RepFigures {
  enquiries: number;
  qualified: number;
  booked: number;
  completed: number;
  purchases: number;
  valueMinor: number;
  firstContactMinutes: number | null;
  timed: number;
  collectedMinor: number;
  outstandingMinor: number;
  overdueMinor: number;
}

export interface RepsMetrics {
  period: MetricPeriod;
  currency: string;
  everyone: RepFigures;
  people: (RepFigures & { id: string; name: string; hasAccess: boolean })[];
  noRep?: RepFigures;
}

export interface SourceFigures {
  enquiries: number;
  qualified: number;
  completed: number;
  purchases: number;
  valueMinor: number;
  collectedMinor: number;
}

export interface CampaignName {
  id: string;
  name: string;
  platform: CampaignPlatform;
  isRemoved?: true;
}

// Since the campaign began. A cost is missing when no spend was typed or
// nobody came.
export interface CampaignCost extends CampaignName {
  spentMinor?: number;
  enquiries: number;
  completed: number;
  sales: number;
  perEnquiryMinor?: number;
  perInspectionMinor?: number;
  perSaleMinor?: number;
}

export interface SourcesMetrics {
  period: MetricPeriod;
  currency: string;
  everything: SourceFigures;
  sources: (SourceFigures & { source: BuyerSource })[];
  campaigns: (SourceFigures & CampaignName)[];
  noCampaign: SourceFigures;
  costs: CampaignCost[];
}

// What became of the AI's suggestions.
export interface AiAnswers {
  used: number;
  changed: number;
  turnedDown: number;
  notAnswered: number;
  waiting: number;
}

export interface AiMetrics {
  period: MetricPeriod;
  everything: AiAnswers;
  kinds: (AiAnswers & { kind: AiSuggestionKind })[];
  people: (Pick<AiAnswers, "used" | "changed" | "turnedDown"> & { id: string; name: string; hasAccess: boolean })[];
  noOne: Pick<AiAnswers, "notAnswered" | "waiting">;
}

export interface SideColumn<T> {
  label: string;
  // For a table's heading, where the full name is too wide.
  short?: string;
  cell: (data: T) => React.ReactNode;
}

export interface SideRow<T> {
  key: string;
  name: string;
  note?: string;
  href?: string;
  // Everything together.
  isTotal?: boolean;
  data: T;
}

export interface SideBySideProps<T> {
  label: string;
  // What a row is: the first column's heading.
  first: string;
  rows: SideRow<T>[];
  // One table each on a desktop; parts of one card on a phone.
  groups: { caption: string; note?: string; columns: SideColumn<T>[] }[];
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

// What the company typed for months before Estapath. A missing figure isn't
// known; it is never 0.
export type BaselineMetrics = Partial<Record<BaselineField, number>>;

export interface Baseline {
  month: string;
  metrics: BaselineMetrics;
  version: number;
  updatedAt: string;
}

export interface Baselines {
  currency: string;
  // The latest month that may be typed.
  lastMonth: string;
  baselines: Baseline[];
}

export interface BaselineScreenProps {
  month?: string;
  // Where to go back to, with its dates and its person.
  section: PerformanceSection;
  filters: MetricFilters;
}

export interface BaselineFormProps {
  data: Baselines;
  month: string;
  person?: string;
  onSaved: () => void;
  // Somebody else saved this month first: read theirs.
  onReload: () => void;
}

export type SectionData = SalesMetrics | CollectionsMetrics | RepsMetrics | SourcesMetrics | AiMetrics;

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

export interface RepsSectionProps {
  data: RepsMetrics;
  filters: MetricFilters;
}

export interface SourcesSectionProps {
  data: SourcesMetrics;
}

export interface AiSectionProps {
  data: AiMetrics;
  filters: MetricFilters;
}

export interface MeaningsProps {
  metrics: MetricKey[];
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
  // The typed month's full name: "May 2026".
  monthName?: string;
  currency: string;
  unit?: FigureUnit;
  // The list behind it; none when there is nothing to open.
  href?: string;
  // Uses the grid's full width: large amounts.
  wide?: boolean;
  children?: React.ReactNode;
}

export interface MonthsChartProps {
  title: string;
  months: MonthFigure[];
  unit?: FigureUnit;
  currency: string;
  today: string;
  // Where a bar goes, and for whom.
  section: PerformanceSection;
  person?: string;
}

export interface ChangeProps {
  metric: MetricKey;
  figure: Figure;
  unit: FigureUnit;
  earlierName: string;
  monthName?: string;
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
  // For a table's heading, where the full name is too wide.
  short?: string;
  // Under the list's title and in the definition: what one row is.
  definition: string[];
}
