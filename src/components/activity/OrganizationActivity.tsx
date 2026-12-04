"use client";

import ActivityLog from "@/components/activity/ActivityLog";
import { TEAM_API } from "@/constants/team";
import { activityContent, ORGANIZATION_LOG_FILTERS } from "@/resources/activity";
import { AuditLogKind } from "@/utils/enum";

export default function OrganizationActivity() {
  return (
    <ActivityLog
      kind={AuditLogKind.Organization}
      url={TEAM_API.AUDIT_EVENTS}
      title={activityContent.organizationTitle}
      description={activityContent.organizationDescription}
      filters={ORGANIZATION_LOG_FILTERS}
    />
  );
}
