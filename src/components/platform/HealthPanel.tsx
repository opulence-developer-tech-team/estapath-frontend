"use client";

import { useEffect, useState } from "react";
import AiSpendMeter from "@/components/ai/AiSpendMeter";
import FormError from "@/components/shared/FormError";
import LoadingState from "@/components/shared/LoadingState";
import PageHeader from "@/components/shared/PageHeader";
import StatusBadge from "@/components/shared/StatusBadge";
import { useHttp } from "@/hooks/useHttp";
import { PLATFORM_API } from "@/constants/platform";
import { platformContent } from "@/resources/platform";
import { formatUsd } from "@/resources/ai";
import { HealthReport, PlatformAiHealth } from "@/types/user";
import { AiLimitLevel, BadgeTone, HttpMethod, ServiceHealth, LoadingShape } from "@/utils/enum";

const toneFor = (health: ServiceHealth) =>
  health === ServiceHealth.Up ? BadgeTone.Good : health === ServiceHealth.Down ? BadgeTone.Bad : BadgeTone.Neutral;

export default function HealthPanel() {
  const { sendHttpRequest, error } = useHttp();
  const [report, setReport] = useState<HealthReport | null>(null);
  const [ai, setAi] = useState<PlatformAiHealth | null>(null);

  useEffect(() => {
    sendHttpRequest({
      requestConfig: { url: PLATFORM_API.HEALTH, method: HttpMethod.Get },
      successRes: (res) => {
        setReport(res.data.data.health as HealthReport);
        setAi(res.data.data.ai as PlatformAiHealth);
      },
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
      {ai && (
        <section aria-labelledby="platform-ai" className="mt-6 flex max-w-2xl flex-col gap-3 rounded-c12 border border-ce2e8f0 bg-cffffff p-4 shadow-card sm:p-6">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 id="platform-ai" className="text-c16 font-inter-700 text-c0f172a">
              {platformContent.aiTitle}
            </h2>
            <p className="text-c14 text-c5b6b80">{platformContent.aiProvider(ai.provider)}</p>
          </div>
          <p className="text-c18 font-inter-700 text-c0f172a tabular-nums">{platformContent.aiCap(formatUsd(ai.spentMicroUsd, true), formatUsd(ai.capMicroUsd))}</p>
          <AiSpendMeter
            label={platformContent.aiMeter}
            percent={ai.percent}
            level={ai.level}
            message={ai.level === AiLimitLevel.Warning ? platformContent.aiLevels.warning(ai.percent) : platformContent.aiLevels[ai.level]}
          />
        </section>
      )}
    </>
  );
}
