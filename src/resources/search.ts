import { SEARCH_MIN_LENGTH } from "@/constants/search";

// UI-M F: the header's one search box.
export const searchContent = {
  label: "Search",
  placeholder: "e.g. Amaka, A-12 or 0803 555 0100",
  open: "Search buyers, sales and payments",
  close: "Close search",
  dialogTitle: "Search",
  buyers: "Buyers",
  sales: "Sales",
  payments: "Payments",
  searching: "Searching…",
  tooShort: `Type at least ${SEARCH_MIN_LENGTH} letters or digits.`,
  noResults: (q: string) => `Nothing matches “${q}”.`,
  // Announced to screen readers when results arrive.
  found: (count: number) => (count === 0 ? "No results." : `${count} ${count === 1 ? "result" : "results"}.`),
  cancelledSale: "Cancelled",
  hint: "Buyers by name or phone, sales by unit or buyer, payments by reference, amount or sender.",
};
