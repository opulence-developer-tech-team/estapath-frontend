import { ROUTES } from "@/constants/auth";

// Relative to /api/v1 (phase 5b: importing records).
export const IMPORT_API = {
  IMPORTS: "/imports",
} as const;

export const importApi = (id: string) => `${IMPORT_API.IMPORTS}/${id}`;
export const importActionApi = (id: string, action: "pages" | "read" | "sheet" | "mapping" | "plans" | "rows" | "rows/bulk" | "dry-run" | "confirm" | "undo" | "abandon" | "errors") =>
  `${importApi(id)}/${action}`;
export const importRowApi = (id: string, rowId: string) => `${importApi(id)}/rows/${rowId}`;
export const importCropApi = (id: string, rowId: string) => `${importRowApi(id, rowId)}/crop`;
export const importPageApi = (id: string, page: number) => `${importApi(id)}/pages/${page}`;

// Pages.
export const importPage = (id: string) => `${ROUTES.IMPORTS}/${id}`;
export const newImportPage = (estateId?: string) => `${ROUTES.IMPORT_NEW}${estateId ? `?estateId=${estateId}` : ""}`;

// What the upload accepts (the API checks the bytes, not this).
export const SHEET_ACCEPT = ".csv,.xlsx,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
export const PHOTO_ACCEPT = "image/jpeg,image/png,image/webp";
// Match the API's limits (config.import and storage); checked there too.
export const SHEET_MAX_BYTES = 5 * 1024 * 1024;
export const PHOTO_MAX_BYTES = 12 * 1024 * 1024;
export const MAX_PHOTOS = 20;
// An upload may take minutes on slow 3G (12 MB at about 50 kB/s).
export const UPLOAD_TIMEOUT_MS = 5 * 60 * 1000;
// While a job runs the page asks for progress this often.
export const IMPORT_POLL_MS = 1500;
// After failed checks: 1.5 s, 3 s, 6 s, 12 s, then every 15 s (A2).
export const IMPORT_POLL_MAX_MS = 15_000;
export const importPollDelay = (failures: number) => Math.min(IMPORT_POLL_MS * 2 ** Math.max(failures - 1, 0), IMPORT_POLL_MAX_MS);
// Rows per page of the review list.
export const IMPORT_ROWS_PAGE = 50;
// The model's own confidence under which a photo reading is Low (the API's rule).
export const PHOTO_LOW_CONFIDENCE = 0.8;
