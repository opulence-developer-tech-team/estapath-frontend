"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useDispatch, useSelector } from "react-redux";
import AppLogo from "@/components/shared/AppLogo";
import { cn } from "@/lib/utils";
import { useHttp } from "@/hooks/useHttp";
import { AUTH_API, ROUTES } from "@/constants/auth";
import { OWNER_NAV, REP_NAV } from "@/resources/dashboard";
import { sharedContent } from "@/resources/shared";
import { ROLE_LABELS } from "@/resources/team";
import { authActions } from "@/store/redux/auth-slice";
import { AppDispatch, RootState } from "@/store/redux";
import { ChildrenProps } from "@/types/dashboard";
import { HttpMethod, Role } from "@/utils/enum";

export default function AppShell({ children }: ChildrenProps) {
  const pathname = usePathname();
  const router = useRouter();
  const dispatch = useDispatch<AppDispatch>();
  const { user, organization } = useSelector((state: RootState) => state.auth);
  const { sendHttpRequest, isLoading } = useHttp();
  const nav = user?.role === Role.OwnerAdmin ? OWNER_NAV : REP_NAV;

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
      <header className="border-b border-ce2e8f0 bg-cffffff">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-3">
          <span className="shrink-0">
            <AppLogo href={ROUTES.DASHBOARD} />
          </span>
          <div className="flex min-w-0 items-center gap-3">
            {/* Shown on phones too (QA2 answer 5): which company, as whom. */}
            <div data-testid="account-summary" className="min-w-0 text-right">
              <p className="truncate text-sm font-medium">{organization?.name}</p>
              <p className="truncate text-xs text-c64748b">{user && ROLE_LABELS[user.role]}</p>
            </div>
            <button
              type="button"
              onClick={signOut}
              disabled={isLoading}
              className="h-11 shrink-0 rounded-lg border border-ce2e8f0 px-3 text-sm hover:bg-cf1f5f9"
            >
              {sharedContent.signOut}
            </button>
          </div>
        </div>
        <nav aria-label="Main" className="mx-auto max-w-5xl overflow-x-auto px-2">
          <ul className="flex gap-1 whitespace-nowrap">
            {nav.map((item) => (
              <li key={item.href}>
                <Link
                  href={item.href}
                  aria-current={pathname === item.href ? "page" : undefined}
                  className={cn(
                    "inline-flex h-11 items-center border-b-2 border-transparent px-3 text-sm text-c64748b hover:text-c0f172a",
                    pathname === item.href && "border-c0f766e font-medium text-c0f172a"
                  )}
                >
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </header>
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-6">{children}</main>
    </div>
  );
}
