import AppShell from "@/components/dashboard/AppShell";
import { preloadApi } from "@/lib/preloadApi";
import { AUTH_API } from "@/constants/auth";
import SessionGate from "@/components/dashboard/SessionGate";
import ClientProvider from "@/components/shared/ClientProvider";

// Signed-in pages render only after the browser has loaded the session
// (cookies are httpOnly and the API is on its own origin), so the server
// can't pre-render them and Next's instant-navigation check would only ever
// see the loading state. Opted out on purpose.
export const instant = false;

export default function DashboardLayout({ children }: LayoutProps<"/">) {
  // Part C (14 December): the session starts loading with the HTML, while
  // the scripts download, instead of after them; SessionGate's request
  // (same address, with credentials) is then answered from it.
  preloadApi(AUTH_API.ME);
  return (
    <ClientProvider>
      <SessionGate>
        <AppShell>{children}</AppShell>
      </SessionGate>
    </ClientProvider>
  );
}
