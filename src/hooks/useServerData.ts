"use client";

import { useLayoutEffect, useRef, useState } from "react";
import { claimToken, isUnused } from "@/lib/serverData";
import { ServerData } from "@/types/serverData";

// Doc 10 §8: a screen's server data, for its first paint only.
// - `first`: the server's data if this tab hasn't used it before, else null
//   (the server's HTML and the browser's first render agree, so there is no
//   hydration mismatch).
// - `readAt`: when it was read, for anything relative to "now" (§8.11).
// - `takeServer()`: in the screen's loading effect. True once, when the
//   server's data is used for this view: skip the browser's request. False
//   afterwards (shown again, Back to a kept answer): read as before.
// - `onHide(clear)`: Next keeps a left screen mounted but hidden (Activity);
//   it drops its data then, so coming back shows the skeleton until the
//   new read arrives, never an old figure as current (requirement B).
export const useServerData = <T,>(initial: ServerData<T> | null | undefined) => {
  const [first] = useState(() => (initial && isUnused(initial.token) ? initial : null));
  const firstRef = useRef(first);
  const takeServer = () => {
    const taken = firstRef.current;
    firstRef.current = null;
    return Boolean(taken && claimToken(taken.token));
  };
  return { first: first?.data ?? null, readAt: first?.readAt ?? null, takeServer };
};

// Runs `clear` when Next hides this screen (it stays mounted, Activity), so
// nothing it showed is shown again as current. Not on the first mount.
export const useClearOnHide = (clear: () => void) => {
  const clearRef = useRef(clear);
  useLayoutEffect(() => {
    clearRef.current = clear;
  });
  useLayoutEffect(() => () => clearRef.current(), []);
};
