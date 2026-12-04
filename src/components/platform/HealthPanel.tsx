"use client";

import { useEffect, useState } from "react";
import FormError from "@/components/shared/FormError";
import PageHeader from "@/components/shared/PageHeader";
import StatusBadge from "@/components/shared/StatusBadge";
import { useHttp } from "@/hooks/useHttp";
import { PLATFORM_API } from "@/constants/platform";
import { platformContent } from "@/resources/platform";
import { HealthReport } from "@/types/user";
import { BadgeTone, HttpMethod, ServiceHealth } from "@/utils/enum";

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
      {report && (
        <dl className="grid max-w-xl gap-3 rounded-c16 border border-cd5ddd9 bg-cffffff shadow-card p-4 text-c14">
          {[
            [platformContent.database, report.database],
            [platformContent.redis, report.redis],
          ].map(([label, health]) => (
            <div key={label} className="flex items-center justify-between">
              <dt>{label}</dt>
              <dd>
                <StatusBadge label={health} tone={toneFor(health as ServiceHealth)} />
              </dd>
            </div>
          ))}
          <p className="text-c55625c">{platformContent.uptime(report.uptimeSeconds)}</p>
        </dl>
      )}
    </>
  );
}
