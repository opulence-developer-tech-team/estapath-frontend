import { Permission, Role } from "@/utils/enum";

// Mirrors ROLE_LABELS / PERMISSION_LABELS in estapath-backend/src/user/constants.ts.
export const ROLE_LABELS: Record<Role, string> = {
  [Role.OwnerAdmin]: "Owner/Admin",
  [Role.SalesRep]: "Sales rep",
};

export const PERMISSION_LABELS: Record<Permission, string> = {
  [Permission.RecordPayments]: "Record payments",
  [Permission.VerifyPayments]: "Verify payments",
  [Permission.ExportData]: "Export data",
};
