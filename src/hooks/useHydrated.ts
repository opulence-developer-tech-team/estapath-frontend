import { useSyncExternalStore } from "react";

const subscribe = () => () => {};

// False in the server-rendered HTML and until React has taken over the page
// in the browser; true from then on.
export const useHydrated = () =>
  useSyncExternalStore(
    subscribe,
    () => true,
    () => false
  );
