"use client";

import AppShell from "@/components/dashboard/AppShell";
import SessionGate from "@/components/dashboard/SessionGate";
import ClientProvider from "@/components/shared/ClientProvider";
import NotFoundMessage from "@/components/shared/NotFoundMessage";

// "Page not found" inside the app, with its menu.
export default function NotFoundSignedIn() {
  return (
    <ClientProvider>
      <SessionGate>
        <AppShell>
          <NotFoundMessage />
        </AppShell>
      </SessionGate>
    </ClientProvider>
  );
}
