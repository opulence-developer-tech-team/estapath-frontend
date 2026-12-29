import { BuyerRef } from "@/types/shared";
import { PaperMessage } from "@/types/issuedReceipt";
import { InstalmentStanding } from "@/utils/paperEnum";

// Mirrors src/buyerStatement/interface.ts in the backend: the statement in
// words, the same the file prints.
interface PaperRow {
  label: string;
  value: string;
}

export interface StatementInstalment {
  due: string;
  amount: string;
  paid: string;
  left: string;
  standing: InstalmentStanding;
  words: string;
}

export interface StatementPaper {
  forLine: string;
  title: string;
  asAt: string;
  totals: PaperRow[];
  sales: { title: string; rows: PaperRow[]; instalments: StatementInstalment[] }[];
  payments: { on: string; how: string; reference?: string; amount: string; receipt?: string }[];
  corrections: string[];
  held: PaperRow[];
  checking: string[];
  notes: string[];
  company: { name: string; phone?: string; address?: string; registrationNumber?: string };
}

export interface BuyerStatement {
  buyer: BuyerRef;
  asOf: string;
  today: string;
  paper: StatementPaper | null;
  why?: string;
}

export interface StatementData {
  statement: BuyerStatement;
}

export interface MadeStatement {
  id: string;
  asOf: string;
  madeOn: string;
  paper: StatementPaper;
  // Not for a removed buyer: there is nobody to send it to.
  message?: PaperMessage;
}
