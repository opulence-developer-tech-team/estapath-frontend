"use client";

import Link from "@/components/shared/PageLink";
import { useCallback, useEffect, useRef, useState } from "react";
import { useSelector } from "react-redux";
import AiBadge from "@/components/ai/AiBadge";
import SuggestionCard from "@/components/ai/SuggestionCard";
import Button from "@/components/shared/Button";
import EmptyState from "@/components/shared/EmptyState";
import FormError from "@/components/shared/FormError";
import Icon from "@/components/shared/Icon";
import LoadingState from "@/components/shared/LoadingState";
import { useHttp } from "@/hooks/useHttp";
import { propertyInfoWrites, trackWrite } from "@/lib/pendingWrites";
import { AI_API, AI_REQUEST_TIMEOUT_MS, aiSuggestionApi, estateAiApi, estateInfoEditPage, estateInfoPage } from "@/constants/estate";
import { sharedContent } from "@/resources/shared";
import { aiContent, READINESS_LABELS, READINESS_SECTIONS } from "@/resources/ai";
import { RootState } from "@/store/redux";
import { EstateAiPanelProps, EstateAiStatus, PublicAiSuggestion } from "@/types/ai";
import { cn } from "@/lib/utils";
import { AiReadinessItem, AiSuggestionStatus, EstateAiState, EstateStatus, HttpMethod, IconName, LoadingShape, Role, SuggestionDecision } from "@/utils/enum";

// /estates/[id]/ai: the estate's Estapath AI. The switch (refused by the API
// while anything is missing, and disabled here), what the AI needs with a
// link to add each missing item, and for Owner/Admins "Suggest buyer
// questions" with each suggestion to accept, edit or reject.
export default function EstateAiPanel({ estate, onChange }: EstateAiPanelProps) {
  const isOwner = useSelector((state: RootState) => state.auth.user?.role) === Role.OwnerAdmin;
  const load = useHttp();
  const toggle = useHttp();
  const run = useHttp();
  const [status, setStatus] = useState<EstateAiStatus | null>(null);
  const [suggestions, setSuggestions] = useState<PublicAiSuggestion[]>([]);
  const [notice, setNotice] = useState<string | null>(null);
  // Once a suggestion is accepted, the way to the draft stays on screen.
  const [acceptedAny, setAcceptedAny] = useState(false);
  const decision = useHttp();
  const [decisionError, setDecisionError] = useState<string | null>(null);
  const { sendHttpRequest: fetchAi } = load;
  // Suggestions decided on this screen (sent or done): a list read that
  // answers late, from before a decision landed, never puts one back.
  const decided = useRef(new Set<string>());
  // Only the newest list read is shown; an older one answering after it is dropped.
  const listRead = useRef(0);

  const refresh = useCallback(() => {
    fetchAi({ requestConfig: { url: estateAiApi(estate.id), method: HttpMethod.Get }, successRes: (res) => setStatus(res.data.data.ai as EstateAiStatus) });
    if (isOwner) {
      const read = ++listRead.current;
      fetchAi({
        requestConfig: { url: AI_API.SUGGESTIONS, method: HttpMethod.Get, params: { estateId: estate.id, status: AiSuggestionStatus.Pending } },
        successRes: (res) => {
          if (read !== listRead.current) return;
          setSuggestions((res.data.data.suggestions as PublicAiSuggestion[]).filter((row) => !decided.current.has(row.id)));
        },
      });
    }
  }, [fetchAi, estate.id, isOwner]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  if (!status) return load.error ? <FormError message={load.error} /> : <LoadingState message={aiContent.loading} shape={LoadingShape.Form} />;

  const { readiness } = status;
  const archived = estate.status === EstateStatus.Archived;
  // Off can always be chosen; on only once everything is there.
  const canSwitch = isOwner && (status.enabled || (readiness.ready && !archived));

  const setEnabled = (enabled: boolean) =>
    toggle.sendHttpRequest({
      requestConfig: { url: estateAiApi(estate.id), method: HttpMethod.Patch, body: { enabled } },
      successRes: (res) => {
        setStatus(res.data.data.ai as EstateAiStatus);
        onChange();
      },
    });

  const suggest = () => {
    setNotice(null);
    run.sendHttpRequest({
      requestConfig: { url: `${estateAiApi(estate.id)}/suggest-questions`, method: HttpMethod.Post, timeout: AI_REQUEST_TIMEOUT_MS },
      successRes: (res) => {
        setNotice(res.data.description as string);
        refresh();
      },
    });
  };

  // Part B: the suggestion leaves the list at once; if the server refuses,
  // it comes back where it was, with the reason.
  const decide = async (suggestion: PublicAiSuggestion, choice: SuggestionDecision, body?: object) => {
    const index = suggestions.findIndex((row) => row.id === suggestion.id);
    setDecisionError(null);
    decided.current.add(suggestion.id);
    setSuggestions((current) => current.filter((row) => row.id !== suggestion.id));
    setNotice(choice === SuggestionDecision.Accept ? aiContent.accepted : aiContent.rejected);
    const outcome: { done?: boolean; refusal?: string; timedOut?: boolean } = {};
    // An accept changes the draft: the property information tab waits for it.
    const sent = decision.sendHttpRequest({
      requestConfig: { url: `${aiSuggestionApi(suggestion.id)}/${choice}`, method: HttpMethod.Patch, body },
      successRes: () => {
        outcome.done = true;
      },
      errorRes: (res) => {
        outcome.refusal = res.data?.description;
      },
      onTimeout: () => {
        outcome.timedOut = true;
      },
    });
    await trackWrite(propertyInfoWrites(estate.id), sent);
    if (outcome.done) {
      if (choice === SuggestionDecision.Accept) setAcceptedAny(true);
      refresh();
      onChange();
      return;
    }
    setNotice(null);
    if (outcome.timedOut) {
      // It may have been decided: read the list again, which shows it only
      // if it is still waiting. The same choice again is safe.
      setDecisionError(sharedContent.maybeSaved);
      decided.current.delete(suggestion.id);
      refresh();
      onChange();
      return;
    }
    decided.current.delete(suggestion.id);
    setSuggestions((current) => (current.some((row) => row.id === suggestion.id) ? current : [...current.slice(0, index), suggestion, ...current.slice(index)]));
    setDecisionError(aiContent.notDecided(outcome.refusal ?? sharedContent.networkError));
  };

  const items = Object.values(AiReadinessItem);
  const missingByItem = new Map(readiness.missing.map((item) => [item.item, item]));

  return (
    <section aria-labelledby="estate-ai" className="flex flex-col gap-4">
      <div>
        <h2 id="estate-ai" className="inline-flex items-center gap-2 text-c18 font-inter-700 text-c0f172a">
          <Icon name={IconName.Sparkle} className="text-c5b21b6" />
          {aiContent.name}
        </h2>
        <p className="mt-1 text-c14 text-c5b6b80">{aiContent.intro}</p>
      </div>

      <div className="flex flex-col gap-3 rounded-c12 border border-ce2e8f0 bg-cffffff p-4 shadow-card sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex min-w-0 flex-col gap-1">
            <p id="ai-switch-label" className="text-c16 font-inter-700 text-c0f172a">
              {aiContent.switchLabel}
            </p>
            <AiBadge ai={{ enabled: status.enabled, state: status.state, ready: readiness.ready, missingCount: readiness.missingCount }} />
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={status.enabled}
            aria-labelledby="ai-switch-label"
            aria-describedby="ai-switch-hint"
            disabled={!canSwitch || toggle.isLoading}
            onClick={() => setEnabled(!status.enabled)}
            className={cn(
              "inline-flex min-h-11 items-center gap-3 rounded-full border px-2 py-1 text-c14 font-inter-600 transition-colors disabled:cursor-not-allowed disabled:opacity-60",
              status.enabled ? "border-c5b21b6 bg-cf5f3ff text-c5b21b6" : "border-c7c8ba1 bg-cffffff text-c334155"
            )}
          >
            <span aria-hidden className={cn("relative h-6 w-11 rounded-full transition-colors", status.enabled ? "bg-c5b21b6" : "bg-c7c8ba1")}>
              <span className={cn("absolute top-0.5 size-5 rounded-full bg-cffffff shadow transition-all", status.enabled ? "left-5.5" : "left-0.5")} />
            </span>
            <span className="pr-2">{status.enabled ? aiContent.on : aiContent.off}</span>
          </button>
        </div>
        <p id="ai-switch-hint" className="text-c14 text-c334155">
          {!isOwner ? aiContent.repNotice : archived ? aiContent.archivedNotice : !readiness.ready && !status.enabled ? aiContent.disabledHint : status.enabled ? aiContent.switchedOnHint : aiContent.switchOffHint}
        </p>
        {status.state === EstateAiState.Inactive && (
          <p role="note" className="flex gap-2 rounded-c12 border border-cf3d58a bg-cfff6df px-4 py-3 text-c14 font-inter-500 text-c7a4a04">
            <Icon name={IconName.Alert} className="mt-0.5 size-4" />
            {archived ? aiContent.archivedNotice : aiContent.inactiveNotice(estate.name)}
          </p>
        )}
        <FormError message={toggle.error} />
      </div>

      <section aria-labelledby="ai-checklist" className="flex flex-col gap-2 rounded-c12 border border-ce2e8f0 bg-cffffff p-4 shadow-card sm:p-5">
        <h3 id="ai-checklist" className="text-c16 font-inter-700 text-c0f172a">
          {aiContent.checklist}
        </h3>
        <p className="text-c14 text-c5b6b80">{aiContent.checklistHint}</p>
        <ul aria-label={aiContent.checklist} className="flex flex-col divide-y divide-cf1f5f9">
          {items.map((item) => {
            const missing = missingByItem.get(item);
            return (
              <li key={item} className="flex flex-col gap-1 py-3">
                <p className="flex items-start gap-2 text-c14 font-inter-600 text-c0f172a">
                  <Icon name={missing ? IconName.Cross : IconName.Check} className={cn("mt-0.5 size-4", missing ? "text-cb42318" : "text-c047857")} />
                  <span>
                    {READINESS_LABELS[item]}
                    <span className={cn("ml-2 font-inter-500", missing ? "text-cb42318" : "text-c047857")}>{missing ? aiContent.missing : aiContent.done}</span>
                  </span>
                </p>
                {missing && (
                  <>
                    <ul className="ml-6 flex list-disc flex-col gap-0.5 pl-4 text-c14 text-c334155">
                      {missing.details.map((detail) => (
                        <li key={detail}>{detail}</li>
                      ))}
                    </ul>
                    {isOwner && !archived && (
                      <Link href={estateInfoEditPage(estate.id, READINESS_SECTIONS[item])} className="ml-6 inline-flex min-h-11 items-center text-c14 font-inter-600 text-c1a5c48 underline underline-offset-4">
                        {aiContent.fix(READINESS_LABELS[item])}
                      </Link>
                    )}
                  </>
                )}
              </li>
            );
          })}
        </ul>
      </section>

      {isOwner && (
        <section aria-labelledby="ai-suggest" className="flex flex-col gap-3 rounded-c12 border border-ce2e8f0 bg-cffffff p-4 shadow-card sm:p-5">
          <h3 id="ai-suggest" className="text-c16 font-inter-700 text-c0f172a">
            {aiContent.suggestTitle}
          </h3>
          <p className="text-c14 text-c5b6b80">{aiContent.suggestIntro}</p>
          <Button className="self-start" isLoading={run.isLoading} disabled={status.state !== EstateAiState.Active} onClick={suggest}>
            <Icon name={IconName.Sparkle} className="size-4" />
            {aiContent.suggest}
          </Button>
          {status.state !== EstateAiState.Active && <p className="text-c14 text-c5b6b80">{aiContent.suggestOff}</p>}
          <FormError message={run.error} />
          {notice && (
            <p role="status" className="rounded-c12 bg-cf5f3ff px-4 py-3 text-c14 text-c5b21b6">
              {notice}{" "}
              {(notice === aiContent.accepted || acceptedAny) && (
                <Link href={estateInfoPage(estate.id)} className="font-inter-600 underline underline-offset-4">
                  {aiContent.openDraft}
                </Link>
              )}
            </p>
          )}
          <FormError message={decisionError} />
          <h4 className="text-c14 font-inter-700 text-c0f172a">{aiContent.pendingTitle}</h4>
          {suggestions.length ? (
            <ul aria-label={aiContent.pendingTitle} className="flex flex-col gap-3">
              {suggestions.map((suggestion) => (
                <SuggestionCard key={suggestion.id} suggestion={suggestion} onDecide={(choice, body) => void decide(suggestion, choice, body)} />
              ))}
            </ul>
          ) : (
            <EmptyState message={aiContent.noPending} />
          )}
        </section>
      )}
    </section>
  );
}
