"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import { BottomChrome, BottomChromeContextValue, SnackbarContextValue, SnackbarMessage } from "@/types/shared";
import { ChildrenProps } from "@/types/dashboard";

// How long a message stays (Material 3: a few seconds; longer with an
// action, so there is time to reach Undo). Paused while hovered or focused.
export const SNACKBAR_MS = 4000;
export const SNACKBAR_WITH_ACTION_MS = 8000;

const SnackbarContext = createContext<SnackbarContextValue>({ show: () => {}, dismiss: () => {} });
const ChromeContext = createContext<BottomChromeContextValue>({ chrome: { navBar: false, fab: false }, setChrome: () => {} });

export const useSnackbar = () => useContext(SnackbarContext);

// The navigation bar and a FAB say they are on screen, so the snackbar
// appears above them, never over them.
export const useBottomChrome = (part: keyof BottomChrome, shown: boolean) => {
  const { setChrome } = useContext(ChromeContext);
  useEffect(() => {
    setChrome(part, shown);
    return () => setChrome(part, false);
  }, [part, shown, setChrome]);
};

// UI-M: one snackbar at a time, at the bottom; a new one replaces the last.
// It is a polite live region, so screen readers announce it without moving
// focus. Escape closes it when focus is inside.
export default function SnackbarProvider({ children }: ChildrenProps) {
  const [snack, setSnack] = useState<(SnackbarMessage & { id: number }) | null>(null);
  const [chrome, setChromeState] = useState<BottomChrome>({ navBar: false, fab: false });
  const [paused, setPaused] = useState(false);
  const counter = useRef(0);

  const dismiss = useCallback(() => setSnack(null), []);
  const show = useCallback((next: SnackbarMessage) => setSnack({ ...next, id: ++counter.current }), []);
  const setChrome = useCallback(
    (part: keyof BottomChrome, shown: boolean) => setChromeState((was) => (was[part] === shown ? was : { ...was, [part]: shown })),
    []
  );

  useEffect(() => {
    if (!snack || paused) return;
    const timer = window.setTimeout(dismiss, snack.action ? SNACKBAR_WITH_ACTION_MS : SNACKBAR_MS);
    return () => window.clearTimeout(timer);
  }, [snack, paused, dismiss]);

  const snackbar = useMemo(() => ({ show, dismiss }), [show, dismiss]);
  const chromeValue = useMemo(() => ({ chrome, setChrome }), [chrome, setChrome]);

  // Above the navigation bar (80 px) and, if there is one, the FAB (56 px + 16 px).
  const offset = cn(
    "bottom-4",
    chrome.navBar &&
      (chrome.fab
        ? "max-sm:bottom-[calc(var(--spacing-nav-bar)+env(safe-area-inset-bottom)+var(--spacing-fab)+24px)]"
        : "max-sm:bottom-[calc(var(--spacing-nav-bar)+env(safe-area-inset-bottom)+8px)]")
  );

  return (
    <SnackbarContext.Provider value={snackbar}>
      <ChromeContext.Provider value={chromeValue}>
        {children}
        <div
          role="status"
          aria-live="polite"
          aria-atomic="true"
          data-testid="snackbar"
          onMouseEnter={() => setPaused(true)}
          onMouseLeave={() => setPaused(false)}
          onFocus={() => setPaused(true)}
          onBlur={() => setPaused(false)}
          onKeyDown={(event) => event.key === "Escape" && dismiss()}
          className={cn("pointer-events-none fixed inset-x-4 z-50 flex justify-center sm:inset-x-6 sm:justify-start lg:left-8", offset)}
        >
          {snack && (
            <div
              key={snack.id}
              className="pointer-events-auto flex min-h-12 w-full max-w-xl animate-[snackbar-in_150ms_var(--ease-standard)] items-center gap-2 rounded-c12 bg-c0f172a py-1 pr-2 pl-4 text-cffffff shadow-raised sm:w-auto sm:min-w-80"
            >
              <p className="flex-1 py-2 text-body-m font-inter-500">{snack.message}</p>
              {snack.action && (
                <button
                  type="button"
                  onClick={() => {
                    snack.action?.onAction();
                    dismiss();
                  }}
                  className="min-h-12 shrink-0 rounded-c12 px-3 text-label-l font-inter-700 text-ce6f0ec underline-offset-4 hover:bg-c334155 hover:underline"
                >
                  {snack.action.label}
                </button>
              )}
            </div>
          )}
        </div>
      </ChromeContext.Provider>
    </SnackbarContext.Provider>
  );
}
