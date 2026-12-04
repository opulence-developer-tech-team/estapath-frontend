"use client";

import ActivityLog from "@/components/activity/ActivityLog";
import { PLATFORM_API } from "@/constants/platform";
import { activityContent, PLATFORM_LOG_FILTERS } from "@/resources/activity";
import { AuditLogKind } from "@/utils/enum";

export default function PlatformActivity() {
  return (
    <ActivityLog
      kind={AuditLogKind.Platform}
      url={PLATFORM_API.AUDIT_EVENTS}
      title={activityContent.platformTitle}
      description={activityContent.platformDescription}
      filters={PLATFORM_LOG_FILTERS}
    />
  );
}
