import { ROUTES } from "@/constants/auth";
import { MetricFilters } from "@/types/metrics";
import { MetricKey, PerformanceSection } from "@/utils/enum";

// Relative to /api/v1.
export const METRICS_API = {
  ROWS: "/metrics/rows",
  BASELINES: "/metrics/baselines",
  [PerformanceSection.Sales]: "/metrics/sales",
  [PerformanceSection.Collections]: "/metrics/collections",
  [PerformanceSection.Reps]: "/metrics/reps",
  [PerformanceSection.Sources]: "/metrics/sources",
  [PerformanceSection.Ai]: "/metrics/ai",
} as const;

export const METRICS_QUERY = {
  SECTION: "section",
  FROM: "from",
  TO: "to",
  // Whose: a person's id, or "none". Missing: everyone.
  PERSON: "person",
  METRIC: "metric",
  MONTH: "month",
} as const;

export const NO_REP = "none";
export const REPS_AT_A_TIME = 10;
// Months offered in the form: two years back.
export const MONTHS_TO_TYPE = 24;

// Everybody side by side: no one person is chosen in these, and nothing is
// compared with an earlier period.
export const FOR_EVERYONE: PerformanceSection[] = [PerformanceSection.Reps, PerformanceSection.Sources, PerformanceSection.Ai];

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;
const PERSON = /^([a-f0-9]{24}|none)$/;

type Read = (key: string) => string | null | undefined;
const kept = (value: string | null | undefined, pattern: RegExp) => (value && pattern.test(value) ? value : undefined);

// The dates and the person in the address; anything else in them is ignored.
export const metricFilters = (read: Read): MetricFilters => ({
  from: kept(read(METRICS_QUERY.FROM), DATE),
  to: kept(read(METRICS_QUERY.TO), DATE),
  person: kept(read(METRICS_QUERY.PERSON), PERSON),
});
export const monthFrom = (value: string | null | undefined) => kept(value, MONTH);
export const metricFrom = (value: string | null | undefined) => Object.values(MetricKey).find((key) => key === value);
export const sectionFrom = (value: string | null | undefined, allowed: PerformanceSection[]) => allowed.find((section) => section === value) ?? allowed[0];

const withQuery = (path: string, query: Record<string, string | undefined>) => {
  const search = new URLSearchParams(Object.entries(query).filter((entry): entry is [string, string] => Boolean(entry[1])));
  return search.size ? `${path}?${search}` : path;
};

// API paths: the web server and the browser ask for the same.
export const sectionPath = (section: PerformanceSection, { from, to, person }: MetricFilters) => withQuery(METRICS_API[section], { from, to, userId: FOR_EVERYONE.includes(section) ? undefined : person });
export const rowsPath = (metric: MetricKey, { from, to, person }: MetricFilters, page = 1) => withQuery(METRICS_API.ROWS, { metric, from, to, userId: person, page: page > 1 ? String(page) : undefined });

// What was typed for the company, or for one person.
export const baselinesPath = (person?: string) => withQuery(METRICS_API.BASELINES, { userId: person });
export const baselineApi = (month: string) => `${METRICS_API.BASELINES}/${month}`;

// Pages.
export const baselinePage = (month: string, section: PerformanceSection, { from, to, person }: MetricFilters = {}) =>
  withQuery(`${ROUTES.PERFORMANCE}/earlier`, { month, section: section === PerformanceSection.Sales ? undefined : section, from, to, person });
export const performancePage = (section: PerformanceSection, { from, to, person }: MetricFilters = {}) =>
  withQuery(ROUTES.PERFORMANCE, { section: section === PerformanceSection.Sales ? undefined : section, from, to, person: FOR_EVERYONE.includes(section) ? undefined : person });
export const metricListPage = (metric: MetricKey, { from, to, person }: MetricFilters = {}) => withQuery(`${ROUTES.PERFORMANCE}/list`, { metric, from, to, person });
