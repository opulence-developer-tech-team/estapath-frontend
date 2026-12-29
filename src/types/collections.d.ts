import { BuyerRef } from "@/types/shared";
// Mirrors ICollections in estapath-backend/src/collections/interface.ts.
export interface CollectionsTotals {
  currency: string;
  today: string;
  monthStart: string;
  collectedMinor: number;
  collectedCount: number;
  pendingMinor: number;
  pendingCount: number;
  overdueMinor: number;
  overdueBuyers: number;
  overdueSales: number;
  coveredMinor: number;
  coveredSales: number;
  dueNext7Minor: number;
  dueNext7Count: number;
  dueNext30Minor: number;
  dueNext30Count: number;
}

export interface OverdueSale {
  saleId: string;
  buyer: BuyerRef;
  unit: { id: string; label: string };
  estate: { id: string; name: string };
  rep?: { id: string; name: string };
  overdueMinor: number;
  overdueCount: number;
  overdueSince: string;
  daysOverdue: number;
  pendingMinor: number;
}

export interface CollectionsData {
  totals: CollectionsTotals;
  overdue: { count: number; items: OverdueSale[] };
}

export interface OverdueSaleRowProps {
  item: OverdueSale;
  currency: string;
  locale?: string;
  showRep: boolean;
}

export interface ExportCsvButtonProps {
  url: string;
  label: string;
  fallbackName: string;
  params?: Record<string, string>;
}
