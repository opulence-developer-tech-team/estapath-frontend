"use client";

import { useState } from "react";
import { Provider } from "react-redux";
import SnackbarProvider from "@/components/shell/SnackbarProvider";
import { AppStore, makeStore } from "@/store/redux";
import { ClientProviderProps } from "@/types/shared";

// One store per browser tab. The sign-in pages, the app and the platform
// console each have this provider in their own layout (Part B, 11 December:
// the public estate page doesn't load the store), and the tab keeps one
// store across them, so signing in doesn't load the account twice. On the
// server a new store per render: never one user's state in another's page.
let browserStore: AppStore | undefined;
const storeForTab = () => (typeof window === "undefined" ? makeStore() : (browserStore ??= makeStore()));

export default function ClientProvider({ children }: ClientProviderProps) {
  const [store] = useState(storeForTab);
  return (
    <Provider store={store}>
      <SnackbarProvider>{children}</SnackbarProvider>
    </Provider>
  );
}
