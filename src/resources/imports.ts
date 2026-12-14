import {
  BadgeTone,
  DateOrder,
  ImportBatchStatus,
  ImportConfidence,
  ImportField,
  ImportIssue,
  ImportJobKind,
  ImportSkipReason,
  ImportSourceKind,
  ImportStep,
  ImportValueSource,
  MappingSource,
} from "@/utils/enum";

// Phase 5b: importing a developer's existing records (09-import-design.md).

export const IMPORT_STATUS_LABELS: Record<ImportBatchStatus, string> = {
  [ImportBatchStatus.Uploaded]: "Uploaded",
  [ImportBatchStatus.Mapping]: "Choose the columns",
  [ImportBatchStatus.Review]: "In review",
  [ImportBatchStatus.DryRun]: "Totals checked",
  [ImportBatchStatus.Confirmed]: "Confirmed",
  [ImportBatchStatus.Importing]: "Importing",
  [ImportBatchStatus.Done]: "Imported",
  [ImportBatchStatus.Failed]: "Stopped",
  [ImportBatchStatus.Undoing]: "Undoing",
  [ImportBatchStatus.Undone]: "Undone",
  [ImportBatchStatus.Abandoned]: "Abandoned",
};

export const IMPORT_STATUS_TONES: Record<ImportBatchStatus, BadgeTone> = {
  [ImportBatchStatus.Uploaded]: BadgeTone.Pending,
  [ImportBatchStatus.Mapping]: BadgeTone.Pending,
  [ImportBatchStatus.Review]: BadgeTone.Pending,
  [ImportBatchStatus.DryRun]: BadgeTone.Pending,
  [ImportBatchStatus.Confirmed]: BadgeTone.Pending,
  [ImportBatchStatus.Importing]: BadgeTone.Pending,
  [ImportBatchStatus.Done]: BadgeTone.Good,
  [ImportBatchStatus.Failed]: BadgeTone.Bad,
  [ImportBatchStatus.Undoing]: BadgeTone.Pending,
  [ImportBatchStatus.Undone]: BadgeTone.Neutral,
  [ImportBatchStatus.Abandoned]: BadgeTone.Neutral,
};

export const IMPORT_STEP_LABELS: Record<ImportStep, string> = {
  [ImportStep.Upload]: "Upload",
  [ImportStep.Map]: "Map",
  [ImportStep.Review]: "Review",
  [ImportStep.Totals]: "Check totals",
  [ImportStep.Confirm]: "Confirm",
};

export const IMPORT_FIELD_LABELS: Record<ImportField, string> = {
  [ImportField.BuyerName]: "Buyer's name",
  [ImportField.Phone]: "Phone",
  [ImportField.Email]: "Email",
  [ImportField.Unit]: "Plot or unit",
  [ImportField.Price]: "Price",
  [ImportField.Plan]: "Payment plan",
  [ImportField.SaleDate]: "Sale date",
  [ImportField.PaymentDate]: "Payment date",
  [ImportField.Amount]: "Payment amount",
  [ImportField.Reference]: "Reference",
  [ImportField.Notes]: "Notes",
  [ImportField.Ignore]: "Not imported",
};

export const CONFIDENCE_LABELS: Record<ImportConfidence, string> = {
  [ImportConfidence.Low]: "Needs you",
  [ImportConfidence.Check]: "Check",
  [ImportConfidence.High]: "Ready",
};

export const CONFIDENCE_TONES: Record<ImportConfidence, BadgeTone> = {
  [ImportConfidence.Low]: BadgeTone.Overdue,
  [ImportConfidence.Check]: BadgeTone.Pending,
  [ImportConfidence.High]: BadgeTone.Good,
};

export const CONFIDENCE_SECTIONS: Record<ImportConfidence, { title: string; description: string }> = {
  [ImportConfidence.Low]: { title: "Needs you", description: "Not imported unless you fix or keep them." },
  [ImportConfidence.Check]: { title: "Check these", description: "Read by Estapath AI, or something to look at. Imported unless you skip them." },
  [ImportConfidence.High]: { title: "Ready", description: "Every value read from its own cell and every rule passed." },
};

export const ISSUE_LABELS: Record<ImportIssue, string> = {
  [ImportIssue.UnreadableAmount]: "The amount couldn't be read",
  [ImportIssue.UnreadableDate]: "The date couldn't be read",
  [ImportIssue.AmbiguousDate]: "The date could be read two ways",
  [ImportIssue.FutureDate]: "The date is after today",
  [ImportIssue.InvalidPhone]: "Not a phone number for this market",
  [ImportIssue.MissingBuyer]: "No buyer named",
  [ImportIssue.MissingUnit]: "No plot or unit",
  [ImportIssue.MissingPrice]: "No price",
  [ImportIssue.MissingSaleDate]: "No sale date",
  [ImportIssue.DuplicatePayment]: "Looks like a payment already in the file",
  [ImportIssue.PhoneMatchesExistingBuyer]: "Matches a buyer already in Estapath",
  [ImportIssue.NameDiffersForPhone]: "Another name for the same phone",
  [ImportIssue.UnitAlreadySold]: "This plot is already sold",
  [ImportIssue.PlanUnknown]: "Plan not found on the estate",
  [ImportIssue.PaidMoreThanPrice]: "Paid more than the price",
  [ImportIssue.ConflictingSaleDetails]: "The sale's details differ between rows",
  [ImportIssue.NeedsPerson]: "A refund, reversal or plan change",
  [ImportIssue.LowConfidence]: "Estapath AI wasn't sure",
  [ImportIssue.NotARecord]: "Not a record",
};

export const SKIP_REASON_LABELS: Record<ImportSkipReason, string> = {
  [ImportSkipReason.Blank]: "Blank row",
  [ImportSkipReason.Totals]: "Totals row",
  [ImportSkipReason.Header]: "A header",
  [ImportSkipReason.NotARecord]: "Not a record",
  [ImportSkipReason.Duplicate]: "Duplicate",
  [ImportSkipReason.Person]: "Skipped by you",
};

export const SOURCE_LABELS: Record<ImportValueSource, string> = {
  [ImportValueSource.Code]: "read from the cell",
  [ImportValueSource.Reader]: "read by Estapath AI",
  [ImportValueSource.Photo]: "read from the photo by Estapath AI",
  [ImportValueSource.Person]: "typed by you",
};

export const DATE_ORDER_LABELS: Record<DateOrder, string> = {
  [DateOrder.DayFirst]: "Day first (05/07/2026 is 5 July)",
  [DateOrder.MonthFirst]: "Month first (05/07/2026 is 7 May)",
};

export const KIND_LABELS: Record<ImportSourceKind, string> = {
  [ImportSourceKind.Sheet]: "A spreadsheet (Excel or CSV)",
  [ImportSourceKind.Photo]: "Photos of a ledger book",
};

export const MAPPING_SOURCE_NOTES: Record<MappingSource, string> = {
  [MappingSource.Ai]: "Estapath AI proposed these from the headers and first rows. Change any that are wrong.",
  [MappingSource.Guess]: "Guessed from the headers. Check each one.",
  [MappingSource.Person]: "As you saved them.",
};

// "Reading row 140 of 312" while a job runs.
const PROGRESS: Record<ImportJobKind, { noun: string; start: string }> = {
  [ImportJobKind.Read]: { noun: "page", start: "Reading the file" },
  [ImportJobKind.Convert]: { noun: "row", start: "Reading the rows" },
  [ImportJobKind.DryRun]: { noun: "buyer", start: "Checking the totals" },
  [ImportJobKind.Import]: { noun: "buyer", start: "Importing" },
  [ImportJobKind.Undo]: { noun: "buyer", start: "Undoing the import" },
};
const PROGRESS_VERB: Record<ImportJobKind, string> = {
  [ImportJobKind.Read]: "Reading",
  [ImportJobKind.Convert]: "Reading",
  [ImportJobKind.DryRun]: "Checking",
  [ImportJobKind.Import]: "Importing",
  [ImportJobKind.Undo]: "Undoing",
};
export const progressText = (kind: ImportJobKind, done: number, total: number) =>
  total > 0 ? `${PROGRESS_VERB[kind]} ${PROGRESS[kind].noun} ${Math.min(done + 1, total).toLocaleString("en")} of ${total.toLocaleString("en")}` : `${PROGRESS[kind].start}…`;

const plural = (count: number, one: string, many = `${one}s`) => `${count.toLocaleString("en")} ${count === 1 ? one : many}`;

export const importsContent = {
  title: "Import records",
  description: "Bring in the buyers, sales and payments you kept in a spreadsheet or a ledger book. Nothing is saved until you confirm.",
  newImport: "New import",
  empty: "No imports yet. Start with a spreadsheet or photos of your ledger.",
  loading: "Loading the import…",
  reconnecting: "Reconnecting… The import carries on; this page catches up when the connection does.",
  loadingList: "Loading imports…",
  listLabel: "Imports",
  pages: (count: number) => plural(count, "page"),
  rowsLine: (rows: number, toImport: number) => `${plural(rows, "row")}, ${toImport.toLocaleString("en")} to import`,
  importedOn: (date: string) => `Imported ${date}`,
  startedOn: (date: string) => `Started ${date}`,
  steps: "Import steps",
  stepOf: (index: number, total: number, label: string) => `Step ${index} of ${total}: ${label}`,
  back: "Imports",

  // Upload
  uploadTitle: "New import",
  uploadDescription: "Choose the estate and the file. Estapath reads it and shows you everything before anything is saved.",
  estate: "Estate",
  chooseEstate: "Choose an estate",
  noEstates: "Add an estate first: imported sales go on its plots.",
  kind: "What are you importing?",
  sheetFile: "Spreadsheet",
  sheetHint: (megabytes: number) => `Excel (.xlsx) or CSV, up to ${megabytes} MB. One row per payment works best; Estapath also reads ledgers kept other ways.`,
  photoFiles: "Ledger photos",
  photoHint: (count: number, megabytes: number) => `Up to ${count} pages, each a clear photo up to ${megabytes} MB. Photograph each page flat, in good light.`,
  dateOrder: "How dates are written",
  dateOrderHint: "From your company's country; change it if this file is different.",
  currency: (currency: string) => `Amounts are read as ${currency}. A figure in another currency is left for you to decide.`,
  upload: "Upload and read",
  uploading: "Uploading…",
  chooseFile: "Choose a file to upload.",
  choosePhotos: "Choose at least one photo.",
  tooManyPhotos: (count: number) => `At most ${count} pages in one import.`,
  fileTooLarge: (name: string, megabytes: number) => `${name} is larger than ${megabytes} MB.`,
  pageOf: (page: number, total: number) => `Uploading page ${page} of ${total}…`,
  sameFile: "Open that import",
  readPages: "Read the pages",
  readCost: (estimate: string, left: string) => `Reading these pages will cost about ${estimate} of Estapath AI, and ${left} is left this month. Read them anyway?`,
  readAnyway: "Read anyway",

  // Map
  mapTitle: "Which column is which?",
  sheet: "Sheet",
  useSheet: "Read this sheet",
  table: (block: number, headerRow: number) => `Table ${block} (header on row ${headerRow})`,
  column: (column: string, header: string) => `Column ${column}${header ? ` "${header}"` : ""}`,
  saveMapping: "Save and read the rows",
  mappingNeedsField: "Choose at least a name, phone or amount column.",
  mappingDuplicate: (field: string) => `${field} is chosen for two columns in one table.`,

  // Review
  reviewTitle: "Review the rows",
  reviewCounts: (counts: { toImport: number; skipped: number; blocking: number }) =>
    `${plural(counts.toImport, "row")} to import, ${counts.skipped.toLocaleString("en")} skipped${counts.blocking ? `, ${plural(counts.blocking, "row")} to fix` : ""}.`,
  acceptHigh: "Import all ready rows",
  verifyAll: "Mark all payments as verified",
  verifyAllHint: "Only if every payment in the file is already checked against the bank. Otherwise they import as waiting to be verified and count in no balance until someone confirms them.",
  skipIssue: (issue: string) => `Skip all: ${issue}`,
  showSection: (count: number) => `Show ${plural(count, "row")}`,
  hideSection: "Hide",
  moreRows: "Show more rows",
  noRows: "None.",
  checkTotals: "Check the totals",
  fixFirst: (count: number) => `Fix or skip ${plural(count, "row")} first.`,
  plansNeeded: "Plans to choose",
  plansNeededHint: "The file names plans this estate doesn't have. Choose an estate plan or enter the terms for each.",
  planFromFile: (name: string, rows: number) => `"${name || "No plan given"}" (${plural(rows, "row")})`,
  planMode: "Use",
  planExisting: "An estate plan",
  planTerms: "These terms",
  planChoose: "Choose a plan",
  depositPercent: "Deposit (%)",
  instalments: "Monthly instalments after the deposit",
  savePlan: "Save",
  planSaved: "Saved",

  // A row
  rowRef: (ref: string) => ref,
  fromLine: (line: number) => `Line ${line}`,
  carried: (row: number) => `Buyer carried down from row ${row}`,
  importRow: "Import",
  skipRow: "Skip",
  verified: "Verified against the bank",
  edit: "Edit",
  editTitle: (ref: string) => `Edit ${ref}`,
  saveRow: "Save",
  cancel: "Cancel",
  rowSaved: "Row saved.",
  source: (text: string, source: string) => `"${text}", ${source}`,
  sourceText: "In the file",
  cropAlt: (ref: string) => `The line of the ledger page for ${ref}`,
  cropLoading: "Loading the photo…",
  cropFailed: "The photo couldn't be loaded.",
  sure: (percent: number) => `${percent}% sure`,
  willImport: "Will be imported",
  willSkip: "Will be skipped",
  dryRunError: "This buyer couldn't be checked:",

  // Totals
  totalsTitle: "Check the totals",
  totalsDescription: "Estapath ran the real import and rolled it back: these are exactly the figures the import will give. Nothing has been saved.",
  totalsStale: "Something changed since these totals were checked. Check them again before confirming.",
  checkAgain: "Check again",
  asImported: "As imported",
  ifConfirmed: "Once all are verified",
  totalsRows: {
    buyers: "Buyers",
    sales: "Sales",
    payments: "Payments",
    price: "Total price",
    paid: "Paid",
    balance: "Balance",
    overdue: "Overdue today",
    credit: "Credit",
    skipped: "Rows skipped",
  },
  buyersLine: (total: number, fresh: number, matched: number) => `${total.toLocaleString("en")} (${fresh.toLocaleString("en")} new, ${matched.toLocaleString("en")} matched)`,
  paymentsLine: (total: number, verified: number) => `${total.toLocaleString("en")} (${verified.toLocaleString("en")} verified)`,
  perBuyer: "Each buyer",
  flagged: "Look at these first",
  matched: "Existing buyer",
  schedule: "See the schedule",
  hideSchedule: "Hide the schedule",
  dueOn: (date: string) => `Due ${date}`,
  buyerTableCaption: "Each buyer's figures from the check",
  columns: { buyer: "Buyer", plots: "Plots", price: "Price", paid: "Paid", balance: "Balance", overdue: "Overdue" },
  errorsTitle: "These buyers couldn't be checked",
  backToReview: "Back to the rows",

  // Confirm
  confirmTitle: "Confirm the import",
  confirmLine: (totals: { buyers: number; sales: number; payments: number; verifiedPayments: number }, paid: string, balance: string) =>
    `Import ${plural(totals.buyers, "buyer")}, ${plural(totals.sales, "sale")} and ${plural(totals.payments, "payment")} (${totals.verifiedPayments.toLocaleString("en")} marked verified): ${paid} paid, ${balance} balance.`,
  confirm: "Confirm and import",
  confirmHint: "Reminders stay off for imported buyers until you turn them on.",

  // Done
  doneTitle: "Imported",
  doneLine: (result: { buyersCreated: number; buyersMatched: number; sales: number; payments: number }) =>
    `${plural(result.buyersCreated, "buyer")} added, ${result.buyersMatched.toLocaleString("en")} matched, ${plural(result.sales, "sale")} and ${plural(result.payments, "payment")} imported.`,
  confirmedBy: (name: string, date: string) => `Confirmed by ${name} on ${date}.`,
  aiCost: (runs: number, cost: string) => `Estapath AI: ${plural(runs, "call")}, ${cost}.`,
  noAi: "Estapath AI wasn't needed.",
  buyersLink: "See the buyers",
  errorsCsv: "Download the rows that weren't imported (CSV)",
  downloadFailed: "The file couldn't be downloaded. Try again.",
  undoTitle: "Undo this import",
  undoUntil: (date: string) => `You can undo the whole import until ${date}. Payments are reversed, sales cancelled and plots freed; the history stays.`,
  undoBlocked: "This import can't be undone now:",
  undoBlockedHint: "Correct the sales one by one from their pages instead.",
  undoReason: "Why are you undoing it?",
  undo: "Undo the import",
  undoChecking: "Checking whether it can be undone…",
  undoneTitle: "Undone",
  undoneLine: (name: string, date: string, reason: string) => `Undone by ${name} on ${date}: ${reason}`,
  failedTitle: "The import stopped",
  tryAgain: "Try again",
  abandon: "Abandon this import",
  abandonHint: "Deletes the uploaded file and rows. Nothing else was saved.",
  abandoned: "This import was abandoned. Nothing from it was saved.",
} as const;
