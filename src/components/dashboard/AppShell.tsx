"use client";

import { useRouter } from "next/navigation";
import { useDispatch, useSelector } from "react-redux";
import AccountMenu from "@/components/dashboard/AccountMenu";
import AppLogo from "@/components/shared/AppLogo";
import NavLinks from "@/components/shared/NavLinks";
import { useHttp } from "@/hooks/useHttp";
import { AUTH_API, ROUTES } from "@/constants/auth";
import { OWNER_NAV, REP_NAV, REP_PAYMENTS_NAV } from "@/resources/dashboard";
import { sharedContent } from "@/resources/shared";
import { ROLE_LABELS } from "@/resources/team";
import { authActions } from "@/store/redux/auth-slice";
import { AppDispatch, RootState } from "@/store/redux";
import { ChildrenProps } from "@/types/dashboard";
import { HttpMethod, NavLayout, Permission, Role } from "@/utils/enum";

// Signed-in pages (achurr's layout): a sticky header with the company and
// role, then the menu as a sidebar on desktop and as tabs on a phone.
export default function AppShell({ children }: ChildrenProps) {
  const router = useRouter();
  const dispatch = useDispatch<AppDispatch>();
  const { user, organization } = useSelector((state: RootState) => state.auth);
  const { sendHttpRequest, isLoading } = useHttp();
  const handlesPayments = user?.permissions.some((permission) => permission === Permission.RecordPayments || permission === Permission.VerifyPayments);
  const nav = user?.role === Role.OwnerAdmin ? OWNER_NAV : handlesPayments ? [REP_NAV[0], REP_NAV[1], REP_PAYMENTS_NAV, ...REP_NAV.slice(2)] : REP_NAV;

  const signOut = () =>
    sendHttpRequest({
      requestConfig: { url: AUTH_API.LOGOUT, method: HttpMethod.Post },
      successRes: () => {
        dispatch(authActions.clear());
        router.replace(ROUTES.SIGN_IN);
      },
    });

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="sticky top-0 z-30 border-b border-ce2e8f0 bg-cffffff">
        <div className="mx-auto flex h-16 max-w-c6xl items-center justify-between gap-3 px-4 sm:h-c18 md:px-8">
          <span className="shrink-0">
            <AppLogo href={ROUTES.DASHBOARD} compact />
          </span>
          <div className="flex min-w-0 items-center gap-3">
            {/* Shown on phones too (QA2 answer 5): which company, as whom. */}
            <div data-testid="account-summary" className="min-w-0 text-right">
              <p className="truncate text-c14 font-inter-600 text-c0f172a">{organization?.name}</p>
              <p className="truncate text-c12 text-c5b6b80">{user && ROLE_LABELS[user.role]}</p>
            </div>
            {user && (
              <span className="shrink-0 sm:hidden">
                <AccountMenu user={user} onSignOut={signOut} isSigningOut={isLoading} />
              </span>
            )}
            <button
              type="button"
              onClick={signOut}
              disabled={isLoading}
              className="hidden h-11 shrink-0 sm:block rounded-c12 border border-ce2e8f0 px-3 text-c14 font-inter-600 text-c0f172a hover:border-c7c8ba1 hover:bg-cf8fafc"
            >
              {sharedContent.signOut}
            </button>
          </div>
        </div>
        <nav aria-label="Main" className="border-t border-cf1f5f9 lg:hidden">
          <NavLinks items={nav} layout={NavLayout.Tabs} />
        </nav>
      </header>
      <div className="mx-auto flex w-full max-w-c6xl flex-1 gap-8 px-4 py-6 md:px-8 lg:py-8">
        <nav aria-label="Main" className="hidden w-c60 shrink-0 lg:block">
          <div className="sticky top-24">
            <NavLinks items={nav} layout={NavLayout.Sidebar} />
          </div>
        </nav>
        <main className="min-w-0 flex-1">{children}</main>
      </div>
    </div>
  );
}
