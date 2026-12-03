"use client";

import { useEffect } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useDispatch, useSelector } from "react-redux";
import AppLogo from "@/components/shared/AppLogo";
import FormError from "@/components/shared/FormError";
import { cn } from "@/lib/utils";
import { useHttp } from "@/hooks/useHttp";
import { ROUTES } from "@/constants/auth";
import { PLATFORM_API } from "@/constants/platform";
import { PLATFORM_NAV, platformContent } from "@/resources/platform";
import { sharedContent } from "@/resources/shared";
import { platformActions } from "@/store/redux/platform-slice";
import { AppDispatch, RootState } from "@/store/redux";
import { ChildrenProps } from "@/types/dashboard";
import { PublicPlatformAdmin } from "@/types/user";
import { HttpMethod } from "@/utils/enum";

// Platform admin pages: loads the signed-in admin, then the shell.
export default function PlatformShell({ children }: ChildrenProps) {
  const pathname = usePathname();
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
    return <div className="p-6">{error ? <FormError message={error} /> : <p className="text-sm text-c64748b">{platformContent.loading}</p>}</div>;
  }

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="border-b border-ce2e8f0 bg-c0f172a text-cffffff">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-3">
          <span className="[&_a]:text-cffffff">
            <AppLogo href={ROUTES.PLATFORM_HOME} />
          </span>
          <div className="flex items-center gap-3">
            <span className="hidden text-sm sm:inline">{admin.email}</span>
            <button type="button" onClick={signOut} className="h-11 rounded-lg border border-c334155 px-3 text-sm">
              {sharedContent.signOut}
            </button>
          </div>
        </div>
        <nav aria-label="Platform" className="mx-auto max-w-5xl overflow-x-auto px-2">
          <ul className="flex gap-1">
            {PLATFORM_NAV.map((item) => (
              <li key={item.href}>
                <Link
                  href={item.href}
                  aria-current={pathname === item.href ? "page" : undefined}
                  className={cn(
                    "inline-flex h-11 items-center border-b-2 border-transparent px-3 text-sm text-c94a3b8",
                    pathname === item.href && "border-cccfbf1 text-cffffff"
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
