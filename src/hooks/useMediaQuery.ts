import { useCallback, useSyncExternalStore } from "react";

// Whether a CSS media query matches, kept up to date. False in the
// server-rendered HTML: screens are designed for phones first.
export const useMediaQuery = (query: string) => {
  const subscribe = useCallback(
    (onChange: () => void) => {
      const media = window.matchMedia(query);
      media.addEventListener("change", onChange);
      return () => media.removeEventListener("change", onChange);
    },
    [query]
  );

  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(query).matches,
    () => false
  );
};
