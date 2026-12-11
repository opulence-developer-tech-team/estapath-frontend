import { FinishingLevel, HouseType, UnitStatus, UnitType } from "@/utils/enum";

export const unitsContent = {
  title: "Plots and units",
  listLabel: "Units",
  filterLabel: "Show units",
  all: "All",
  add: "Add unit",
  loading: "Loading units…",
  empty: "No plots or units yet.",
  emptyOwner: "No plots or units yet. Add each plot or house with its size and price.",
  emptyFiltered: "None with this status.",
  // Search (P2-FIX: estates can have hundreds of plots).
  search: "Search by plot number",
  emptySearch: (query: string) => `No plot or unit matches “${query}”.`,
  // Desktop column headings.
  columns: { unit: "Plot or unit", size: "Type and size", price: "Price", status: "Status", actions: "Actions" },
  // Form
  addTitle: "Add a plot or unit",
  editTitle: (label: string) => `Edit ${label}`,
  label: "Plot or unit number",
  labelHint: "As on the estate layout, for example A-12.",
  type: "Type",
  size: "Size",
  sizeUnit: "Size unit",
  price: (currency: string) => `Price (${currency})`,
  priceHint: "The full price. Payment plans are added separately.",
  badPrice: "Please enter the price as a number, for example 15000000.",
  save: "Add unit",
  cancel: "Cancel",
  // Row
  edit: "Edit",
  reserve: "Reserve",
  release: "Make available",
  remove: "Remove",
  confirmRemove: (label: string) => `Remove ${label}? It is kept in your records but no longer listed.`,
  fromSale: "Set by a sale",
  rowActions: (label: string) => `Actions for ${label}`,
  closeActions: "Close",
  // House details (11 December): houses and apartments only.
  house: {
    legend: "House details",
    hint: "Optional. Shown to your team and in exports; add them to a price in the property information to show buyers.",
    bedrooms: "Bedrooms",
    bathrooms: "Bathrooms",
    houseType: "House type",
    floor: "Floor",
    floorHint: "0 for the ground floor.",
    finishing: "Finishing",
    notSet: "Not set",
    offPlan: "Off-plan (not built yet)",
    expectedCompletion: "Expected completion",
    badNumber: "Bedrooms, bathrooms and floor must be whole numbers.",
    needsCompletion: "Please enter the expected completion date of the off-plan unit.",
  },
};

export const HOUSE_TYPE_LABELS: Record<HouseType, string> = {
  [HouseType.Terrace]: "Terrace",
  [HouseType.SemiDetached]: "Semi-detached",
  [HouseType.Detached]: "Detached",
  [HouseType.Duplex]: "Duplex",
  [HouseType.Bungalow]: "Bungalow",
  [HouseType.Other]: "Other",
};

export const FINISHING_LABELS: Record<FinishingLevel, string> = {
  [FinishingLevel.Carcass]: "Carcass",
  [FinishingLevel.SemiFinished]: "Semi-finished",
  [FinishingLevel.FullyFinished]: "Fully finished",
};

export const UNIT_TYPE_LABELS: Record<UnitType, string> = {
  [UnitType.Plot]: "Plot",
  [UnitType.House]: "House",
  [UnitType.Apartment]: "Apartment",
  [UnitType.Other]: "Other",
};

export const UNIT_STATUS_LABELS: Record<UnitStatus, string> = {
  [UnitStatus.Available]: "Available",
  [UnitStatus.Reserved]: "Reserved",
  [UnitStatus.Sold]: "Sold",
  [UnitStatus.Allocated]: "Allocated",
};

// Size units come from the organisation's market; these are their names.
const SIZE_UNIT_LABELS: Record<string, string> = {
  sqm: "m²",
  plot: "plot",
  acre: "acre",
  hectare: "hectare",
};

export const sizeUnitLabel = (code: string, value?: number) => {
  const label = SIZE_UNIT_LABELS[code] ?? code;
  return value !== undefined && value !== 1 && /^[a-z]+$/.test(label) ? `${label}s` : label;
};

// "C-147", "c147" and "C 147" all find C-147: letters and digits only, any case.
export const unitSearchKey = (text: string) => text.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
