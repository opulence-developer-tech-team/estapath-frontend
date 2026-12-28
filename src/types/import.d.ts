import { DateOrder, DepositType, InstalmentAmountRule } from "@/utils/enum";
import { ImportBatchStatus, ImportConfidence, ImportField, ImportIssue, ImportJobKind, ImportRowDecision, ImportSkipReason, ImportSourceKind, ImportValueSource, MappingSource, UndoBlock } from "@/utils/importEnum";

// Mirrors importPresenter in estapath-backend/src/importBatch/present.ts.

export interface ImportColumnMapping {
  column: string;
  header: string;
  field: ImportField;
}

export interface ImportBlockMapping {
  block: number;
  headerRow: number;
  columns: ImportColumnMapping[];
}

export interface ImportCounts {
  rows: number;
  records: number;
  toImport: number;
  skipped: number;
  high: number;
  check: number;
  low: number;
  blocking: number;
  verified: number;
}

export interface ImportTotals {
  buyers: number;
  newBuyers: number;
  matchedBuyers: number;
  sales: number;
  payments: number;
  verifiedPayments: number;
  verifiedMinor: number;
  priceMinor: number;
  paidMinor: number;
  balanceMinor: number;
  overdueMinor: number;
  creditMinor: number;
  paidAsImportedMinor: number;
  balanceAsImportedMinor: number;
  overdueAsImportedMinor: number;
  rowsSkipped: number;
}

export interface ImportDryRunSale {
  unitLabel: string;
  priceMinor: number;
  paidMinor: number;
  balanceMinor: number;
  overdueMinor: number;
  creditMinor: number;
  instalments: { dueDate: string; amountDueMinor: number; paidMinor: number }[];
}

export interface ImportDryRunBuyer {
  key: string;
  name: string;
  phoneE164?: string;
  existingBuyerId?: string;
  sales: ImportDryRunSale[];
  priceMinor: number;
  paidMinor: number;
  balanceMinor: number;
  overdueMinor: number;
  creditMinor: number;
  paidAsImportedMinor: number;
  flagged: boolean;
  error?: string;
}

export interface ImportDryRun {
  at: string;
  revision: number;
  ok: boolean;
  stale: boolean;
  totals: ImportTotals;
  buyers: ImportDryRunBuyer[];
  errors: { rowNumber: number; message: string }[];
  durationMs: number;
}

export interface ImportTerms {
  depositType: DepositType;
  depositMinor?: number;
  depositBasisPoints?: number;
  instalmentCount: number;
  instalmentAmountRule: InstalmentAmountRule;
}

export interface ImportPlanChoice {
  name: string;
  paymentPlanId?: string;
  terms?: ImportTerms;
}

export interface ImportResult {
  buyersCreated: number;
  buyersMatched: number;
  unitsCreated: number;
  sales: number;
  payments: number;
  verified: number;
  durationMs: number;
}

export interface PublicImport {
  id: string;
  code: string;
  estate: { id: string; name: string };
  kind: ImportSourceKind;
  status: ImportBatchStatus;
  files: { name: string; format?: string; page?: number; read: boolean }[];
  sheetNames: string[];
  sheet?: string;
  dateOrder: DateOrder;
  currency: string;
  mapping: { proposedBy: MappingSource; blocks: ImportBlockMapping[] } | null;
  planChoices: ImportPlanChoice[];
  plansNeeded: { name: string; rows: number }[];
  revision: number;
  counts: ImportCounts;
  dryRun: ImportDryRun | null;
  working: { kind: ImportJobKind; state: string } | null;
  progress: { kind: ImportJobKind; done: number; total: number } | null;
  notice: string | null;
  aiCostMicroUsd: number;
  aiRuns: number;
  confirmedBy: { id: string; name: string } | null;
  confirmedAt?: string;
  importedAt?: string;
  result: ImportResult | null;
  undoneBy: { id: string; name: string } | null;
  undoneAt?: string;
  undoReason?: string;
  undoUntil?: string;
  createdAt: string;
}

export interface ImportSummary {
  id: string;
  code: string;
  estate: { id: string; name: string };
  kind: ImportSourceKind;
  status: ImportBatchStatus;
  name?: string;
  pages: number;
  counts: ImportCounts;
  paidMinor?: number;
  importedAt?: string;
  createdAt: string;
}

export interface ImportRowValues {
  buyerName?: string;
  phoneE164?: string;
  email?: string;
  unitLabel?: string;
  priceMinor?: number;
  planName?: string;
  saleDate?: string;
  paymentDate?: string;
  amountMinor?: number;
  reference?: string;
  notes?: string;
}

export interface ImportRowField {
  field: ImportField;
  text: string;
  source: ImportValueSource;
  value?: string | number;
  confidence?: number;
  ambiguous?: boolean;
}

export interface ImportRow {
  id: string;
  number: number;
  ref: string;
  page?: number;
  line?: number;
  hasCrop: boolean;
  cells: { column: string; text: string }[];
  fields: ImportRowField[];
  values?: ImportRowValues;
  inheritedFrom?: number;
  issues: { issue: ImportIssue; blocking: boolean; detail?: string }[];
  confidence: ImportConfidence;
  skipReason?: ImportSkipReason;
  decision: ImportRowDecision;
  decidedBy?: string;
  verified: boolean;
  edited: boolean;
  dryRunError?: string;
  created?: { buyerId?: string; saleId?: string; paymentId?: string };
}

export interface ImportUndoCheck {
  canUndo: boolean;
  blockers: { block: UndoBlock; message: string }[];
}

export interface ImportPartProps {
  batch: PublicImport;
  // The copy an action returned (or a fresh read).
  onChange: (batch: PublicImport) => void;
}
