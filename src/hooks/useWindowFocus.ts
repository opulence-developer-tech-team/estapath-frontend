import { useEffect } from "react";

// Calls onFocus when the page is shown again: the window regains focus, or
// the tab becomes visible (phones switch apps without a focus event).
export const useWindowFocus = (onFocus: () => void) => {
  useEffect(() => {
    let last = 0;
    // Focus and visibility often fire together; one refresh is enough.
    const handle = () => {
      if (document.visibilityState !== "visible" || Date.now() - last < 1000) return;
      last = Date.now();
      onFocus();
    };
    window.addEventListener("focus", handle);
    document.addEventListener("visibilitychange", handle);
    return () => {
      window.removeEventListener("focus", handle);
      document.removeEventListener("visibilitychange", handle);
    };
  }, [onFocus]);
};
