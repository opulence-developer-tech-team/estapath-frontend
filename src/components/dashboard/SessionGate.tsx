"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { ROUTES } from "@/constants/auth";
import { useDispatch, useSelector } from "react-redux";
import { useHttp } from "@/hooks/useHttp";
import { AUTH_API } from "@/constants/auth";
import { dashboardContent } from "@/resources/dashboard";
import { authActions } from "@/store/redux/auth-slice";
import { AppDispatch, RootState } from "@/store/redux";
import { ChildrenProps } from "@/types/dashboard";
import { SignedInAccount } from "@/types/user";
import { HttpMethod } from "@/utils/enum";
import FormError from "@/components/shared/FormError";

// Loads the signed-in account once per tab. A 401 (after one refresh try)
// sends the visitor to sign in (useHttp).
export default function SessionGate({ children }: ChildrenProps) {
  const dispatch = useDispatch<AppDispatch>();
  const router = useRouter();
  const user = useSelector((state: RootState) => state.auth.user);
  const signedOut = useSelector((state: RootState) => state.auth.signedOut);
  const { sendHttpRequest, error } = useHttp();

  useEffect(() => {
    if (user) return;
    // Signed out on purpose: no session to load, and nothing has "expired".
    if (signedOut) {
      router.replace(ROUTES.SIGN_IN);
      return;
    }
    sendHttpRequest({
      requestConfig: { url: AUTH_API.ME, method: HttpMethod.Get },
      successRes: (res) => dispatch(authActions.setAccount(res.data.data as SignedInAccount)),
    });
  }, [user, signedOut, router, sendHttpRequest, dispatch]);

  if (user) return <>{children}</>;

  return (
    <div className="mx-auto w-full max-w-md p-6" aria-busy="true">
      {error ? <FormError message={error} /> : <p className="text-c14 text-c55625c">{dashboardContent.loadingAccount}</p>}
    </div>
  );
}
