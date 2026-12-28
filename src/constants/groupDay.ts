import { ROUTES } from "@/constants/auth";

// Relative to /api/v1.
export const GROUP_DAYS_API = "/inspection-days";
export const groupDayApi = (id: string) => `${GROUP_DAYS_API}/${id}`;
export const groupDayBuyersApi = (id: string) => `${groupDayApi(id)}/buyers`;
export const groupDayBuyerApi = (id: string, buyerId: string) => `${groupDayBuyersApi(id)}/${buyerId}`;
export const groupDayMarksApi = (id: string) => `${groupDayApi(id)}/marks`;
export const groupDayArrivalsApi = (id: string) => `${groupDayApi(id)}/arrivals`;

// Marks kept on this phone until they are saved (lib/waitingMarks.ts). The
// shell reads it when somebody signs out.
export const WAITING_MARKS_KEY = "estapath.waitingMarks";

export const GROUP_DAYS_PAGE = `${ROUTES.INSPECTIONS}/days`;
export const GROUP_DAY_NEW_PAGE = `${GROUP_DAYS_PAGE}/new`;
export const groupDayPage = (id: string) => `${GROUP_DAYS_PAGE}/${id}`;
export const groupDayAddPage = (id: string) => `${groupDayPage(id)}/add`;
export const groupDayInvitePage = (id: string) => `${groupDayPage(id)}/invite`;
export const groupDayChangePage = (id: string) => `${groupDayPage(id)}/change`;

// The server's limits (estapath-backend/src/inspectionDay/constants.ts).
export const GROUP_DAY_LIMITS = { meetingPoint: 200, note: 500, seats: 1000, guests: 10, addAtOnce: 50, reason: 300 } as const;
