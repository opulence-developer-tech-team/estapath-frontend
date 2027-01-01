"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useSelector } from "react-redux";
import EstateForm from "@/components/estates/EstateForm";
import PaymentPlanForm from "@/components/paymentPlans/PaymentPlanForm";
import SetupProgress from "@/components/setup/SetupProgress";
import SetupReady from "@/components/setup/SetupReady";
import FormError from "@/components/shared/FormError";
import LoadingState from "@/components/shared/LoadingState";
import PageHeader from "@/components/shared/PageHeader";
import Link from "@/components/shared/PageLink";
import { useSnackbar } from "@/components/shell/SnackbarProvider";
import ManyUnitsForm from "@/components/units/ManyUnitsForm";
import { ROUTES } from "@/constants/auth";
import { SETUP_API } from "@/constants/setup";
import { useHttp } from "@/hooks/useHttp";
import { useHydrated } from "@/hooks/useHydrated";
import { useMarket } from "@/hooks/useMarket";
import { useServerData } from "@/hooks/useServerData";
import { setupWords } from "@/lib/setupWords";
import { setupContent, SETUP_STEP_WORDS } from "@/resources/setup";
import { RootState } from "@/store/redux";
import { InSetup, Setup, SetupAnswer, SetupPanelProps } from "@/types/setup";
import { HttpMethod, LoadingShape, SetupStep } from "@/utils/enum";
import { missingStep, nothingToSetUp, REQUIRED_STEPS } from "@/utils/setup";

// Where the keyboard and a screen reader go on when a step is done.
const TOP_ID = "setup-step";

// /setup: a new company's first estate, its plots and one payment plan (doc
// 19 §A). Each step saves through the normal form and route; then the
// records are read again and the first step that is missing is shown, so
// another phone or another Owner goes on at the right place.
export default function SetupPanel({ initial, pending }: SetupPanelProps) {
  const router = useRouter();
  const snackbar = useSnackbar();
  const hydrated = useHydrated();
  const user = useSelector((state: RootState) => state.auth.user)!;
  const organization = useSelector((state: RootState) => state.auth.organization);
  const server = useServerData(initial);
  const { market, error: marketError } = useMarket(server.first?.[1].market, pending);
  const { sendHttpRequest, error } = useHttp();
  const [setup, setSetup] = useState<Setup | null>(() => {
    const first = server.first?.[0].setup ?? null;
    return nothingToSetUp(first) ? null : first;
  });

  const show = useCallback(
    (next: Setup | null) => {
      if (nothingToSetUp(next)) router.replace(ROUTES.DASHBOARD);
      else setSetup(next);
    },
    [router]
  );
  const read = useCallback((then: (next: Setup | null) => void) => sendHttpRequest({ requestConfig: { url: SETUP_API, method: HttpMethod.Get }, successRes: (res) => then((res.data.data as SetupAnswer).setup) }), [sendHttpRequest]);

  useEffect(() => {
    if (pending) return;
    if (!server.takeServer()) void read(show);
    else if (nothingToSetUp(server.first?.[0].setup ?? null)) router.replace(ROUTES.DASHBOARD);
    // server is this mount's own; it never changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pending, read, show, router]);

  const step = setup && missingStep(setup);
  const wordsName = setupWords.name(user.id, organization?.id ?? "", step ?? "");
  // Read once the scripts run: the server's HTML can't know them.
  const kept = useMemo(() => (hydrated ? setupWords.read<unknown>(wordsName) : null), [hydrated, wordsName]);

  if (pending || !setup || !market) {
    const failed = error ?? marketError;
    return failed ? <FormError message={failed} /> : <LoadingState message={setupContent.loading} shape={LoadingShape.Form} />;
  }
  if (!step) return <SetupReady setup={setup} />;

  const toTop = () => {
    window.scrollTo(0, 0);
    document.getElementById(TOP_ID)?.focus({ preventScroll: true });
  };
  const inSetup = <Words,>(): InSetup<Words> => ({
    kept: kept as Words | null,
    onKeep: (words) => setupWords.write(wordsName, words),
    onSaved: () => {
      setupWords.forget(wordsName);
      setSetup(null);
      void read((next) => {
        show(next);
        toTop();
      });
    },
    // The other Owner saved this step, or this tap did and its answer was
    // lost: the records say. Otherwise the form stays as it is.
    onUnsure: () =>
      void read((next) => {
        if (next && missingStep(next) === step) return;
        setupWords.forget(wordsName);
        snackbar.show({ message: setupContent.alreadySaved });
        show(next);
        toTop();
      }),
  });

  const words = SETUP_STEP_WORDS[step as keyof typeof SETUP_STEP_WORDS];
  // Kept words start the form afresh with them; typing never does.
  const key = `${step}:${kept ? "kept" : "new"}`;
  return (
    <div id={TOP_ID} tabIndex={-1} className="max-w-2xl outline-none">
      <SetupProgress done={REQUIRED_STEPS.indexOf(step)} total={REQUIRED_STEPS.length} />
      <PageHeader title={words.title} description={words.description} />
      {step === SetupStep.Estate && <EstateForm key={key} setup={inSetup()} />}
      {step === SetupStep.Units && <ManyUnitsForm key={key} estateId={setup.estate!.id} market={market} setup={inSetup()} />}
      {step === SetupStep.Plan && <PaymentPlanForm key={key} estateId={setup.estate!.id} market={market} examplePriceMinor={setup.estate!.examplePriceMinor} setup={inSetup()} />}
      <div className="mt-3 flex justify-center">
        <Link href={ROUTES.DASHBOARD} className="inline-flex min-h-12 items-center text-c14 font-inter-600 text-c1a5c48 underline underline-offset-4">
          {setupContent.lookAround}
        </Link>
      </div>
    </div>
  );
}
