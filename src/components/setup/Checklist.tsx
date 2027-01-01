"use client";

import { useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import ChecklistRow from "@/components/setup/ChecklistRow";
import Button from "@/components/shared/Button";
import ButtonLink from "@/components/shared/ButtonLink";
import FormError from "@/components/shared/FormError";
import Icon from "@/components/shared/Icon";
import { useSnackbar } from "@/components/shell/SnackbarProvider";
import { AUTH_API } from "@/constants/auth";
import { newImportPage } from "@/constants/import";
import { SETUP_API } from "@/constants/setup";
import { useHttp } from "@/hooks/useHttp";
import { useHydrated } from "@/hooks/useHydrated";
import { cn } from "@/lib/utils";
import { CHECKLIST_WORDS, checklistContent } from "@/resources/checklist";
import { setupContent } from "@/resources/setup";
import { authActions } from "@/store/redux/auth-slice";
import { AppDispatch, RootState } from "@/store/redux";
import { ChecklistProps } from "@/types/setup";
import { PublicUser } from "@/types/user";
import { ButtonVariant, HttpMethod, IconName, SetupStep, SetupStepState } from "@/utils/enum";
import { checklistView, stepHref } from "@/utils/checklist";
import { firstPaymentAction } from "@/utils/setup";

const CARD = "rounded-c12 border border-ce2e8f0 bg-cffffff p-4 shadow-card";
const LINK = "min-h-12 text-c14 font-inter-600 text-c1a5c48 underline underline-offset-4 disabled:opacity-60";

// The checklist on Home (doc 19 §B): how many steps are done, the next one
// with its button, and the few after it. Worked out from the records on every
// read; skipping and closing are the company's, hiding is each person's own.
export default function Checklist({ setup, asLine, opened, onChanged }: ChecklistProps) {
  const dispatch = useDispatch<AppDispatch>();
  const snackbar = useSnackbar();
  const { user, organization } = useSelector((state: RootState) => state.auth);
  const { sendHttpRequest, isLoading, error } = useHttp();
  // As every button: it waits for the page's scripts.
  const busy = !useHydrated() || isLoading;
  const [open, setOpen] = useState(!asLine || Boolean(opened));
  const [all, setAll] = useState(false);
  const { done, total, canHide, coming } = checklistView(setup);

  const change = (body: unknown, then: () => void) => sendHttpRequest({ requestConfig: { url: SETUP_API, method: HttpMethod.Patch, body }, successRes: then });
  const skip = (step: SetupStep, skipped: boolean) => void change({ step, skipped }, onChanged);
  const close = () => void change({ close: true }, () => organization && dispatch(authActions.setOrganization({ ...organization, settingUp: false })));
  const setHidden = (checklistHidden: boolean) =>
    void sendHttpRequest({
      requestConfig: { url: AUTH_API.FIRST_STEPS, method: HttpMethod.Patch, body: { checklistHidden } },
      successRes: (res) => {
        dispatch(authActions.setUser((res.data.data as { user: PublicUser }).user));
        snackbar.show({ message: checklistHidden ? checklistContent.hidden : checklistContent.kept });
      },
    });

  if (setup.allSet) {
    return (
      <section aria-labelledby="checklist" className={CARD}>
        <h2 id="checklist" className="text-c18 font-inter-700 text-c0f172a">
          {checklistContent.allSet}
        </h2>
        <p className="mt-1 mb-4 text-c14 text-c5b6b80">{checklistContent.allSetDescription}</p>
        <FormError message={error} />
        <Button type="button" onClick={close} isLoading={isLoading}>
          {checklistContent.close}
        </Button>
      </section>
    );
  }

  const next = setup.next!;
  const words = CHECKLIST_WORDS[next];
  if (!open) {
    return (
      <button
        type="button"
        aria-expanded={false}
        disabled={busy}
        onClick={() => setOpen(true)}
        className="flex min-h-14 w-full items-center justify-between gap-3 rounded-c12 border border-ce2e8f0 bg-cffffff px-4 py-2 text-left shadow-card hover:border-c7c8ba1"
      >
        <span>
          <span className="block text-c14 font-inter-700 text-c0f172a">{checklistContent.line(done, total)}</span>
          <span className="block text-c14 text-c5b6b80">{checklistContent.lineNext(words.label)}</span>
        </span>
        <Icon name={IconName.ChevronDown} className="text-c1a5c48" />
      </button>
    );
  }

  const first = next === SetupStep.FirstPayment ? firstPaymentAction(setup.firstPayment) : null;
  return (
    <section aria-labelledby="checklist" className={CARD}>
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="checklist" className="text-c18 font-inter-700 text-c0f172a">
          {checklistContent.title}
        </h2>
        <p className="text-c12 font-inter-600 text-c5b6b80">{checklistContent.done(done, total)}</p>
      </div>
      {/* Drawn with classes: the security policy drops a style="" in the server's HTML. */}
      <div aria-hidden data-testid="checklist-bar" className="mt-3 grid grid-flow-col gap-1">
        {Array.from({ length: total }, (_, index) => (
          <span key={index} className={cn("h-1.5 rounded-full", index < done ? "bg-c1a5c48" : "bg-ce2e8f0")} />
        ))}
      </div>
      <div className="mt-4 flex flex-col gap-3 rounded-c12 border-2 border-c1a5c48 bg-cf8fafc p-4">
        <div>
          <p className="text-c12 font-inter-600 text-c1a5c48 uppercase">{checklistContent.next}</p>
          <h3 className="text-c16 font-inter-700 text-c0f172a">{words.title}</h3>
          <p className="text-c14 text-c5b6b80">{words.reason}</p>
          {first?.for && <p className="mt-1 text-c14 font-inter-600 text-c0f172a">{setupContent.forBuyer(first.for)}</p>}
        </div>
        <ButtonLink href={stepHref(next, setup)}>{first?.label ?? words.action}</ButtonLink>
        {first && setup.estate && (
          <ButtonLink href={newImportPage(setup.estate.id)} variant={ButtonVariant.Secondary}>
            {setupContent.haveSheet}
          </ButtonLink>
        )}
        {canHide && !first && (
          <button type="button" disabled={busy} onClick={() => skip(next, true)} aria-label={checklistContent.skipLabel(words.label)} className={LINK}>
            {checklistContent.skip}
          </button>
        )}
      </div>
      <ul className="mt-3 flex flex-col">
        {!all && canHide && <ChecklistRow step={SetupStep.Company} state={SetupStepState.Done} label={checklistContent.requiredDone} onSkip={skip} />}
        {(all ? setup.steps : coming).map(({ step, state }) => (
          <ChecklistRow
            key={step}
            step={step}
            state={state}
            href={state === SetupStepState.Open && canHide ? stepHref(step, setup) : undefined}
            busy={busy}
            onSkip={skip}
          />
        ))}
      </ul>
      <FormError message={error} />
      <div className="flex flex-wrap items-center justify-between gap-x-4">
        <button type="button" disabled={busy} aria-expanded={all} onClick={() => setAll(!all)} className={LINK}>
          {all ? checklistContent.showFewer : checklistContent.showAll}
        </button>
        {(asLine || !canHide) && (
          <button type="button" disabled={busy} onClick={() => setOpen(false)} className={LINK}>
            {checklistContent.fold}
          </button>
        )}
        {canHide && (
          <button type="button" disabled={busy} onClick={() => setHidden(!user?.checklistHidden)} className={LINK}>
            {user?.checklistHidden ? checklistContent.keepOnHome : checklistContent.hide}
          </button>
        )}
      </div>
    </section>
  );
}
