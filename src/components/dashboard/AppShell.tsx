"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useDispatch, useSelector } from "react-redux";
import AccountMenu from "@/components/dashboard/AccountMenu";
import AppLogo from "@/components/shared/AppLogo";
import NavLinks from "@/components/shared/NavLinks";
import FetchAheadProvider from "@/components/shell/FetchAheadProvider";
import MoreSheet from "@/components/shell/MoreSheet";
import SearchDialog from "@/components/shell/SearchDialog";
import SearchPanel from "@/components/shell/SearchPanel";
import { NavigationBar, NavigationRail } from "@/components/shell/PrimaryNav";
import { useBottomChrome } from "@/components/shell/SnackbarProvider";
import { useGoneBuyers } from "@/hooks/useGoneBuyers";
import { useHttp } from "@/hooks/useHttp";
import { useHydrated } from "@/hooks/useHydrated";
import { AUTH_API, ROUTES } from "@/constants/auth";
import { WAITING_MARKS_KEY } from "@/constants/groupDay";
import { sharedContent } from "@/resources/shared";
import { ROLE_LABELS } from "@/resources/team";
import { navigationContent } from "@/resources/navigation";
import { authActions } from "@/store/redux/auth-slice";
import { AppDispatch, RootState } from "@/store/redux";
import { AppShellProps } from "@/types/dashboard";
import { homeFor, isActive, navigationFor } from "@/utils/navigation";
import { setupWords } from "@/lib/setupWords";
import { openMessages } from "@/lib/openMessages";
import { HomeHint, HttpMethod, NavLayout, SessionHintCookie } from "@/utils/enum";

// Signed-in pages: a sticky header with the company and role, then the menu.
// UI-M (Material 3 navigation by window width):
// - phones (under 640 px): a navigation bar fixed at the bottom with the
//   role's four main pages and More, labels always shown;
// - tablets (640–1023 px): the same destinations in a rail on the left;
// - desktop (1024 px and up): the full sidebar, as before.
// More opens a sheet with every other page and Sign out.
export default function AppShell({ children, pending = false }: AppShellProps) {
  const router = useRouter();
  const pathname = usePathname();
  const dispatch = useDispatch<AppDispatch>();
  const { user, organization } = useSelector((state: RootState) => state.auth);
  const { sendHttpRequest, isLoading } = useHttp();
  const [moreOpen, setMoreOpen] = useState(false);
  const nav = useMemo(() => (user ? navigationFor(user, organization?.settingUp) : null), [user, organization?.settingUp]);
  // Doc 18 §B: the bar's screens are fetched ahead, then More's; Settings' are not.
  const screens = useMemo(() => (nav ? [...nav.primary, ...nav.more.filter((section) => !section.title).flatMap((section) => section.items)].map((item) => item.href) : []), [nav]);
  const moreActive = Boolean(nav?.more.some((section) => section.items.some((item) => isActive(pathname, item))));
  const closeMore = useCallback(() => setMoreOpen(false), []);
  // Doc 10 §8: the server's HTML shows the frame before the scripts run;
  // Sign out needs them, so it is disabled until then.
  const hydrated = useHydrated();
  useBottomChrome("navBar", true);
  useGoneBuyers(user?.id);
  // Phase 6: "/" (the home screen icon) opens this person's home page.
  useEffect(() => {
    if (user) document.cookie = `${SessionHintCookie.Home}=${homeFor(user) === ROUTES.TODAY ? HomeHint.Today : HomeHint.Main}; path=/; max-age=31536000; samesite=lax`;
  }, [user]);

  const signOut = () => {
    // Marks kept at a group day's gate go with the session (17 §B4).
    if (localStorage.getItem(WAITING_MARKS_KEY) && !window.confirm(sharedContent.marksWaiting)) return;
    sendHttpRequest({
      requestConfig: { url: AUTH_API.LOGOUT, method: HttpMethod.Post },
      successRes: () => {
        openMessages.clear();
        localStorage.removeItem(WAITING_MARKS_KEY);
        setupWords.forgetAll();
        setMoreOpen(false);
        dispatch(authActions.clear());
        router.replace(ROUTES.SIGN_IN);
      },
    });
  };

  // UI-M is on every signed-in screen (data-ui-m: 48 px touch targets on
  // phones and the UI-M styles of shared components).
  return (
    <FetchAheadProvider screens={screens}>
    <div data-ui-m className="flex min-h-dvh flex-col">
      {/* Doc 10 §8: the placeholder frame (`pending`) is replaced by the real
          one when the session arrives, and anything opened in it (More, the
          search, the account menu) would vanish with it: its buttons and
          fields wait. Its links work as links. */}
      <fieldset disabled={pending} className="contents">
      <header className="sticky top-0 z-30 border-b border-ce2e8f0 bg-cffffff pt-[env(safe-area-inset-top)]">
        <div className="mx-auto flex h-16 max-w-c6xl items-center justify-between gap-4 px-4 sm:h-c18 md:px-8">
          {/* The home link is a 48 px target like every other control. */}
          <span className="shrink-0 [&>a]:inline-flex [&>a]:min-h-12 [&>a]:min-w-12 [&>a]:items-center">
            <AppLogo href={homeFor(user)} compact />
          </span>
          {/* UI-M F: one search for buyers, sales and payments; an icon
              opening a full-screen search on phones. */}
          <div className="hidden max-w-md min-w-0 flex-1 sm:block">
            <SearchPanel />
          </div>
          <div className="flex min-w-0 items-center gap-2 sm:gap-4">
            {/* Shown on phones too (QA2 answer 5): which company, as whom. */}
            <div data-testid="account-summary" className="min-w-0 text-right">
              <p className="truncate text-title-s font-inter-600 text-c0f172a">{organization?.name}</p>
              <p className="truncate text-body-s text-c5b6b80">{user && ROLE_LABELS[user.role]}</p>
            </div>
            <span className="shrink-0 sm:hidden">
              <SearchDialog />
            </span>
            {user && (
              <span className="shrink-0 sm:hidden">
                <AccountMenu user={user} onSignOut={signOut} isSigningOut={isLoading} />
              </span>
            )}
            <button
              type="button"
              onClick={signOut}
              disabled={isLoading || !hydrated}
              className="hidden h-12 shrink-0 rounded-c12 border border-ce2e8f0 px-4 text-label-l font-inter-600 text-c0f172a hover:border-c7c8ba1 hover:bg-cf8fafc disabled:opacity-60 sm:block"
            >
              {sharedContent.signOut}
            </button>
          </div>
        </div>
      </header>
      {nav && (
        <>
          <NavigationRail items={nav.primary} moreActive={moreActive} moreOpen={moreOpen} onMore={() => setMoreOpen(true)} />
          <NavigationBar items={nav.primary} moreActive={moreActive} moreOpen={moreOpen} onMore={() => setMoreOpen(true)} />
          <MoreSheet sections={nav.more} open={moreOpen} onClose={closeMore} onSignOut={signOut} isSigningOut={isLoading} />
        </>
      )}
      {/* Room for the navigation bar on phones and the rail on tablets. */}
      <div className="pb-[calc(var(--spacing-nav-bar)+env(safe-area-inset-bottom))] sm:pb-0 sm:max-lg:pl-(--spacing-nav-rail)">
        <div className="mx-auto flex w-full max-w-c6xl flex-1 gap-8 px-4 py-6 md:px-8 lg:py-8">
          <nav aria-label={navigationContent.mainLabel} className="hidden w-c60 shrink-0 lg:block">
            <div className="sticky top-24">{nav && <NavLinks items={nav.all} layout={NavLayout.Sidebar} />}</div>
          </nav>
          <main className="min-w-0 flex-1">{children}</main>
        </div>
      </div>
      </fieldset>
    </div>
    </FetchAheadProvider>
  );
}
