import { Suspense } from "react";
import AppShell from "@/components/dashboard/AppShell";
import { preloadApi } from "@/lib/preloadApi";
import { readSession } from "@/lib/serverApi";
import { AUTH_API } from "@/constants/auth";
import SessionGate from "@/components/dashboard/SessionGate";
import ClientProvider from "@/components/shared/ClientProvider";
import { PageSkeleton } from "@/components/shell/PageSkeletons";
import { dashboardContent } from "@/resources/dashboard";
import { ServerData } from "@/types/serverData";
import { ChildrenProps } from "@/types/dashboard";
import { SignedInAccount } from "@/types/user";

// The rest of the app still renders after the session loads; the opt-out
// goes last, once every screen reads the session only inside its
// boundaries (doc 10 §8.7).
export const instant = false;

// Doc 10 §8 design C. The frame streams first: the layout waits on nothing.
// The session is read on the web server inside the boundary, in parallel
// with the screen's own data (the page reads that inside its own boundary).
export default function DashboardLayout({ children }: LayoutProps<"/">) {
  return (
    <ClientProvider>
      <Suspense
        fallback={
          <AppShell pending>
            <PageSkeleton label={dashboardContent.loadingAccount} />
          </AppShell>
        }
      >
        <SignedInFrame>{children}</SignedInFrame>
      </Suspense>
    </ClientProvider>
  );
}

// Starts the session read and hands it on without waiting for it, so the
// screen below starts its own read at the same time.
function SignedInFrame({ children }: ChildrenProps) {
  const session = readSession();
  return (
    <>
      <Suspense fallback={null}>
        <SessionPreload session={session} />
      </Suspense>
      <SessionGate session={session}>
        <AppShell>{children}</AppShell>
      </SessionGate>
    </>
  );
}

// Part C's preload (doc 10 §2) now only when the server has no session (it
// fell back): the browser then starts /auth/me with the HTML, while the
// scripts download, and SessionGate's request is answered from it.
async function SessionPreload({ session }: { session: Promise<ServerData<SignedInAccount> | null> }) {
  if (!(await session)) preloadApi(AUTH_API.ME);
  return null;
}
