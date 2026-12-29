import { SEARCH_MIN_LENGTH } from "@/constants/search";
import type { ReceiptStanding } from "@/utils/paperEnum";

// Keyed by the value itself: the search is on every page, and the paper enums
// load only with the pages that need them (doc 10 §8.17).
export const FOUND_STANDING: Record<`${ReceiptStanding}`, string> = {
  valid: "Valid",
  replaced: "Replaced",
  not_valid: "No longer valid",
};

// UI-M F: the header's one search box.
export const searchContent = {
  label: "Search",
  placeholder: "e.g. Amaka, A-12 or TRF-2291",
  open: "Search buyers, sales and payments",
  close: "Close search",
  dialogTitle: "Search",
  buyers: "Buyers",
  sales: "Sales",
  payments: "Payments",
  receipts: "Receipts",
  searching: "Searching…",
  tooShort: `Type at least ${SEARCH_MIN_LENGTH} letters or digits.`,
  noResults: (q: string) => `Nothing matches “${q}”.`,
  // Announced to screen readers when results arrive.
  found: (count: number) => (count === 0 ? "No results." : `${count} ${count === 1 ? "result" : "results"}.`),
  cancelledSale: "Cancelled",
  hint: "Buyers by name or phone, sales by unit or buyer, payments by reference, amount or sender, receipts by number.",
};
