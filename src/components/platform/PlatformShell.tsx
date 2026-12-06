"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useDispatch, useSelector } from "react-redux";
import AppLogo from "@/components/shared/AppLogo";
import FormError from "@/components/shared/FormError";
import LoadingState from "@/components/shared/LoadingState";
import NavLinks from "@/components/shared/NavLinks";
import { useHttp } from "@/hooks/useHttp";
import { ROUTES } from "@/constants/auth";
import { PLATFORM_API } from "@/constants/platform";
import { PLATFORM_NAV, platformContent } from "@/resources/platform";
import { sharedContent } from "@/resources/shared";
import { platformActions } from "@/store/redux/platform-slice";
import { AppDispatch, RootState } from "@/store/redux";
import { ChildrenProps } from "@/types/dashboard";
import { PublicPlatformAdmin } from "@/types/user";
import { HttpMethod, NavLayout, NavTheme, LoadingShape } from "@/utils/enum";

// Platform admin pages: loads the signed-in admin, then the shell.
export default function PlatformShell({ children }: ChildrenProps) {
  const router = useRouter();
  const dispatch = useDispatch<AppDispatch>();
  const admin = useSelector((state: RootState) => state.platform.admin);
  const { sendHttpRequest, error } = useHttp();

  useEffect(() => {
    if (admin) return;
    sendHttpRequest({
      requestConfig: { url: PLATFORM_API.ME, method: HttpMethod.Get },
      successRes: (res) => dispatch(platformActions.setAdmin(res.data.data.admin as PublicPlatformAdmin)),
    });
  }, [admin, sendHttpRequest, dispatch]);

  const signOut = () =>
    sendHttpRequest({
      requestConfig: { url: PLATFORM_API.LOGOUT, method: HttpMethod.Post },
      successRes: () => {
        dispatch(platformActions.clear());
        router.replace(ROUTES.PLATFORM_LOGIN);
      },
    });

  if (!admin) {
    return (
      <div data-ui-m className="mx-auto w-full max-w-c6xl p-6">
        {error ? <FormError message={error} /> : <LoadingState message={platformContent.loading} shape={LoadingShape.Detail} />}
      </div>
    );
  }

  return (
    // UI-M on the staff console too.
    <div data-ui-m className="flex min-h-dvh flex-col">
      <header className="sticky top-0 z-30 bg-c0f172a text-cffffff">
        <div className="mx-auto flex h-16 max-w-c6xl items-center justify-between gap-3 px-4 sm:h-c18 md:px-8">
          <span className="flex shrink-0 items-center gap-3">
            <AppLogo href={ROUTES.PLATFORM_HOME} onDark compact />
            <span className="hidden rounded-full bg-c334155 px-2.5 py-1 text-c12 font-inter-600 sm:inline">{platformContent.consoleBadge}</span>
          </span>
          <div className="flex min-w-0 items-center gap-3">
            <span className="hidden truncate text-c14 text-ccbd5e1 sm:inline">{admin.email}</span>
            <button
              type="button"
              onClick={signOut}
              className="h-11 shrink-0 rounded-c12 border border-ccbd5e1/40 px-3 text-c14 font-inter-600 text-cffffff hover:bg-cffffff/10"
            >
              {sharedContent.signOut}
            </button>
          </div>
        </div>
        <nav aria-label="Platform" className="mx-auto max-w-c6xl md:px-6">
          <NavLinks items={PLATFORM_NAV} layout={NavLayout.Tabs} theme={NavTheme.Dark} />
        </nav>
      </header>
      <main className="mx-auto w-full max-w-c6xl flex-1 px-4 py-6 md:px-8 lg:py-8">{children}</main>
    </div>
  );
}
