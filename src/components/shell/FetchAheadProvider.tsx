"use client";

import { createContext, useContext, useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { whenQuiet } from "@/lib/quietNetwork";
import { FetchAheadProviderProps } from "@/types/shared";
import { FetchAhead } from "@/utils/enum";

// Outside the signed-in app (sign-in, an estate's public page) links behave
// as Next's own do.
const FetchAheadContext = createContext(FetchAhead.Everything);

export const useFetchAhead = () => useContext(FetchAheadContext);

// A tap that opens another page of the app here: not a new tab, not a file.
const opensAPage = (event: MouseEvent) => {
  if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return false;
  const link = event.target instanceof Element ? event.target.closest("a") : null;
  return Boolean(link?.href) && link!.origin === window.location.origin && !link!.target && !link!.hasAttribute("download") && link!.pathname !== window.location.pathname;
};

// Doc 18 §B: on a slow phone everything fetched ahead shares one queue with
// the screen somebody has just tapped. So the menu's own screens go first,
// two at a time (the bar's, then More's), the page's other links only when
// the connection is free, and a tap stops all of it. All four of the bar's at
// once put up to 0.9 s of their scripts before the tapped screen's; one at a
// time left the last of them cold for ten seconds.
const AT_A_TIME = 2;

export default function FetchAheadProvider({ screens, children }: FetchAheadProviderProps) {
  const router = useRouter();
  const pathname = usePathname();
  const [state, setState] = useState({ phase: FetchAhead.Menu, pathname });
  // A new page has opened: start again.
  if (state.pathname !== pathname) setState({ phase: FetchAhead.Menu, pathname });
  const { phase } = state;
  const fetched = useRef(new Set<string>());

  useEffect(() => {
    if (phase !== FetchAhead.Menu) return;
    let giveUp = () => {};
    const next = () => {
      // Somebody who asked their phone to save data pays for every screen
      // fetched ahead: only what is on the screen, as before.
      const saves = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
      const some = saves ? [] : screens.filter((href) => href !== pathname && !fetched.current.has(href)).slice(0, AT_A_TIME);
      if (!some.length) return setState((was) => (was.phase === FetchAhead.Menu ? { ...was, phase: FetchAhead.Everything } : was));
      for (const screen of some) {
        fetched.current.add(screen);
        router.prefetch(screen);
      }
      giveUp = whenQuiet(next);
    };
    giveUp = whenQuiet(next);
    return () => giveUp();
  }, [phase, pathname, router, screens]);

  useEffect(() => {
    const stop = (event: MouseEvent) => {
      if (opensAPage(event)) setState((was) => ({ ...was, phase: FetchAhead.Stopped }));
    };
    // Before the link's own handler, so its request is the next to leave.
    document.addEventListener("click", stop, true);
    return () => document.removeEventListener("click", stop, true);
  }, []);

  return <FetchAheadContext value={phase}>{children}</FetchAheadContext>;
}
