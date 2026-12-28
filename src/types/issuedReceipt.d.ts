import { ReceiptStanding } from "@/utils/enum";

// Mirrors src/issuedReceipt/interface.ts in the backend: the receipt in
// words, the same the file prints.
export interface ReceiptPaper {
  forLine: string;
  title: string;
  number: string;
  madeOn: string;
  replaces?: string;
  amount: string;
  amountInWords: string;
  rows: { label: string; value: string }[];
  notes: string[];
  company: { name: string; phone?: string; address?: string; registrationNumber?: string };
}

export interface IssuedReceipt {
  id: string;
  paymentId: string;
  buyer: { id: string; name: string };
  number: string;
  standing: ReceiptStanding;
  replacedBy?: string;
  createdAt: string;
  madeBy: string;
  paper: ReceiptPaper;
}

export interface PaymentReceiptsData {
  canMake: boolean;
  why?: string;
  canNamePlot: boolean;
  // The buyer's name was put right since: an Owner/Admin may make it again.
  canCorrectName: boolean;
  buyer?: { id: string; name: string };
  receipts: IssuedReceipt[];
}
