import { AuditEntity } from "@/utils/auditEnum";
import { AuditLogKind } from "@/utils/enum";

export interface ActivityLogProps {
  kind: AuditLogKind;
  // Relative to /api/v1.
  url: string;
  title: string;
  description: string;
  filters: ActivityFilterOption[];
}

export interface ActivityFilterOption {
  value: AuditEntity | "";
  label: string;
}
