"use client";

import { useEffect, useState } from "react";
import AiSpendMeter from "@/components/ai/AiSpendMeter";
import FormError from "@/components/shared/FormError";
import LoadingState from "@/components/shared/LoadingState";
import PageHeader from "@/components/shared/PageHeader";
import StatusBadge from "@/components/shared/StatusBadge";
import { useHttp } from "@/hooks/useHttp";
import { AI_API } from "@/constants/estate";
import { AI_MODEL_LABELS, AI_OUTCOME_LABELS, AI_TASK_LABELS, aiUsageContent, formatUsd } from "@/resources/ai";
import { AiUsage } from "@/types/ai";
import { formatDateTime } from "@/utils/format";
import { AiLimitLevel, AiRunOutcome, AiTask, BadgeTone, HttpMethod, LoadingShape } from "@/utils/enum";

const OUTCOME_TONES: Record<AiRunOutcome, BadgeTone> = {
  [AiRunOutcome.Ok]: BadgeTone.Good,
  [AiRunOutcome.ValidationFailed]: BadgeTone.Rejected,
  [AiRunOutcome.Refused]: BadgeTone.Rejected,
  [AiRunOutcome.Error]: BadgeTone.Bad,
  [AiRunOutcome.Blocked]: BadgeTone.Neutral,
};

// /settings/ai-usage (Owner/Admin): this month's Estapath AI spend against
// the plan's allowance, the model per task, totals per task and the latest
// runs. Read-only; a platform admin changes the allowance.
export default function AiUsagePanel() {
  const { sendHttpRequest, error } = useHttp();
  const [usage, setUsage] = useState<AiUsage | null>(null);

  useEffect(() => {
    sendHttpRequest({ requestConfig: { url: AI_API.USAGE, method: HttpMethod.Get }, successRes: (res) => setUsage(res.data.data.usage as AiUsage) });
  }, [sendHttpRequest]);

  if (!usage) return error ? <FormError message={error} /> : <LoadingState message={aiUsageContent.loading} shape={LoadingShape.Form} />;

  const { organization: limit } = usage;
  const level = limit.level;
  const levelText = level === AiLimitLevel.Warning ? aiUsageContent.levels[AiLimitLevel.Warning](limit.percent) : aiUsageContent.levels[level];

  return (
    <div className="flex flex-col gap-4">
      <PageHeader title={aiUsageContent.title} description={aiUsageContent.intro} />

      <div className="flex flex-col gap-3 rounded-c12 border border-ce2e8f0 bg-cffffff p-4 shadow-card sm:p-5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <p className="text-c14 font-inter-600 text-c334155">
            {aiUsageContent.plan(usage.plan)} · {aiUsageContent.month(usage.month)}
          </p>
          <p className="text-c18 font-inter-700 text-c0f172a">{aiUsageContent.spent(formatUsd(limit.spentMicroUsd), formatUsd(limit.allowanceMicroUsd))}</p>
        </div>
        <AiSpendMeter label={aiUsageContent.meterLabel} percent={limit.percent} level={level} message={levelText} />
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <section aria-labelledby="ai-models" className="flex flex-col gap-2 rounded-c12 border border-ce2e8f0 bg-cffffff p-4 shadow-card sm:p-5">
          <h2 id="ai-models" className="text-c16 font-inter-700 text-c0f172a">
            {aiUsageContent.models}
          </h2>
          <dl className="flex flex-col divide-y divide-cf1f5f9">
            {Object.values(AiTask).map((task) => (
              <div key={task} className="flex flex-wrap justify-between gap-2 py-2 text-c14">
                <dt className="text-c334155">{AI_TASK_LABELS[task]}</dt>
                <dd className="font-inter-600 text-c0f172a">{AI_MODEL_LABELS[usage.models[task]] ?? usage.models[task]}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section aria-labelledby="ai-totals" className="flex flex-col gap-2 rounded-c12 border border-ce2e8f0 bg-cffffff p-4 shadow-card sm:p-5">
          <h2 id="ai-totals" className="text-c16 font-inter-700 text-c0f172a">
            {aiUsageContent.totals}
          </h2>
          {usage.totals.length ? (
            <dl className="flex flex-col divide-y divide-cf1f5f9">
              {usage.totals.map((total) => (
                // dt and its dd's directly inside the one wrapper (a valid <dl>).
                <div key={total.task} className="flex flex-wrap justify-between gap-x-2 gap-y-0.5 py-2 text-c14">
                  <dt className="text-c334155">{AI_TASK_LABELS[total.task] ?? total.task}</dt>
                  <dd className="font-inter-600 text-c0f172a">{formatUsd(total.costMicroUsd, true)}</dd>
                  <dd className="basis-full text-c12 text-c5b6b80">
                    {aiUsageContent.runsCount(total.runs)} · {aiUsageContent.tokens(total.inputTokens, total.outputTokens)}
                  </dd>
                </div>
              ))}
            </dl>
          ) : (
            <p className="text-c14 text-c5b6b80">{aiUsageContent.noRuns}</p>
          )}
        </section>
      </div>

      <section aria-labelledby="ai-runs" className="flex flex-col gap-2 rounded-c12 border border-ce2e8f0 bg-cffffff p-4 shadow-card sm:p-5">
        <h2 id="ai-runs" className="text-c16 font-inter-700 text-c0f172a">
          {aiUsageContent.runs}
        </h2>
        {usage.runs.length ? (
          <ul aria-label={aiUsageContent.runs} className="flex flex-col divide-y divide-cf1f5f9">
            {usage.runs.map((run) => (
              <li key={run.id} className="flex flex-col gap-1 py-3 text-c14">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-inter-600 text-c0f172a">
                    {AI_TASK_LABELS[run.task] ?? run.task}
                    {run.estate && <span className="font-inter-500 text-c334155"> · {run.estate.name}</span>}
                  </p>
                  <StatusBadge label={AI_OUTCOME_LABELS[run.outcome] ?? run.outcome} tone={OUTCOME_TONES[run.outcome] ?? BadgeTone.Neutral} />
                </div>
                <p className="text-c12 text-c5b6b80">
                  {formatDateTime(run.createdAt)} · {aiUsageContent.by(run.requestedBy?.name ?? aiUsageContent.formerMember)} · {AI_MODEL_LABELS[run.model] ?? run.model}
                </p>
                <p className="text-c12 text-c5b6b80">
                  {aiUsageContent.tokens(run.inputTokens, run.outputTokens)} · {formatUsd(run.costMicroUsd, true)}
                </p>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-c14 text-c5b6b80">{aiUsageContent.noRuns}</p>
        )}
      </section>
    </div>
  );
}
