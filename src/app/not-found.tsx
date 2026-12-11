import type { Metadata } from "next";
import { cookies } from "next/headers";
import AuthFrame from "@/components/auth/AuthFrame";
import AppShell from "@/components/dashboard/AppShell";
import SessionGate from "@/components/dashboard/SessionGate";
import NotFoundMessage from "@/components/shared/NotFoundMessage";
import ClientProvider from "@/components/shared/ClientProvider";
import { sharedContent } from "@/resources/shared";
import { SessionHintCookie } from "@/utils/enum";

export const metadata: Metadata = { title: sharedContent.notFoundTitle };

// Any address that matches no page. Signed in (the session hint cookie,
// as the proxy reads it): inside the app, with its menu. Signed out: in the
// sign-in frame. Either way a link home. A sale or payment that doesn't
// exist keeps its own message on its own page.
export default async function NotFound() {
  const signedIn = (await cookies()).has(SessionHintCookie.User);
  if (!signedIn) {
    return (
      <ClientProvider>
        <AuthFrame>
          <NotFoundMessage />
        </AuthFrame>
      </ClientProvider>
    );
  }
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
