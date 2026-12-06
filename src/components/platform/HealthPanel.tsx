"use client";

import { useEffect, useState } from "react";
import FormError from "@/components/shared/FormError";
import LoadingState from "@/components/shared/LoadingState";
import PageHeader from "@/components/shared/PageHeader";
import StatusBadge from "@/components/shared/StatusBadge";
import { useHttp } from "@/hooks/useHttp";
import { PLATFORM_API } from "@/constants/platform";
import { platformContent } from "@/resources/platform";
import { HealthReport } from "@/types/user";
import { BadgeTone, HttpMethod, ServiceHealth, LoadingShape } from "@/utils/enum";

const toneFor = (health: ServiceHealth) =>
  health === ServiceHealth.Up ? BadgeTone.Good : health === ServiceHealth.Down ? BadgeTone.Bad : BadgeTone.Neutral;

export default function HealthPanel() {
  const { sendHttpRequest, error } = useHttp();
  const [report, setReport] = useState<HealthReport | null>(null);

  useEffect(() => {
    sendHttpRequest({
      requestConfig: { url: PLATFORM_API.HEALTH, method: HttpMethod.Get },
      successRes: (res) => setReport(res.data.data.health as HealthReport),
    });
  }, [sendHttpRequest]);

  return (
    <>
      <PageHeader title={platformContent.healthTitle} description={platformContent.healthDescription} />
      <FormError message={error} />
      {!report && !error && <LoadingState message={platformContent.loading} shape={LoadingShape.Detail} />}
      {report && (
        <div className="max-w-2xl rounded-c12 border border-ce2e8f0 bg-cffffff shadow-card">
          <dl className="divide-y divide-cf1f5f9">
            {[
              [platformContent.database, report.database],
              [platformContent.redis, report.redis],
            ].map(([label, health]) => (
              <div key={label} className="flex min-h-16 items-center justify-between gap-3 px-4 sm:px-6">
                <dt className="text-c16 font-inter-600 text-c0f172a">{label}</dt>
                <dd>
                  <StatusBadge label={health} tone={toneFor(health as ServiceHealth)} />
                </dd>
              </div>
            ))}
          </dl>
          <p className="rounded-b-c16 border-t border-cf1f5f9 bg-cf8fafc px-4 py-3 text-c14 text-c5b6b80 tabular-nums sm:px-6">
            {platformContent.uptime(report.uptimeSeconds)}
          </p>
        </div>
      )}
    </>
  );
}
