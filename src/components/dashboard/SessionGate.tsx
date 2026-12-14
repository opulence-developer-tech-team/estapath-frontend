"use client";

import { use, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ROUTES } from "@/constants/auth";
import { useDispatch, useSelector, useStore } from "react-redux";
import { useHttp } from "@/hooks/useHttp";
import { useServerData } from "@/hooks/useServerData";
import { AUTH_API } from "@/constants/auth";
import { dashboardContent } from "@/resources/dashboard";
import { authActions } from "@/store/redux/auth-slice";
import { AppDispatch, RootState } from "@/store/redux";
import { SessionGateProps } from "@/types/dashboard";
import { SignedInAccount } from "@/types/user";
import { HttpMethod } from "@/utils/enum";
import FormError from "@/components/shared/FormError";

// Loads the signed-in account once per tab. A 401 (after one refresh try)
// sends the visitor to sign in (useHttp).
// Doc 10 §8: the web server usually read the account already (`session`);
// then it goes into the tab's store before anything below renders, so the
// server's HTML and the browser's first render show the same frame, and the
// browser doesn't read it again. Without it (the server fell back, or this
// is an answer Next kept from earlier), it is read here as before.
export default function SessionGate({ children, session }: SessionGateProps) {
  const initial = session ? use(session) : null;
  const dispatch = useDispatch<AppDispatch>();
  const store = useStore<RootState>();
  const router = useRouter();
  const server = useServerData(initial);
  // Before the first render below: on the web server a store for this
  // request only, in the browser the tab's store (empty on a page load).
  useState(() => {
    if (server.first && !store.getState().auth.user) dispatch(authActions.setAccount(server.first));
  });
  const user = useSelector((state: RootState) => state.auth.user);
  const signedOut = useSelector((state: RootState) => state.auth.signedOut);
  const { sendHttpRequest, error } = useHttp();

  useEffect(() => {
    const fromServer = server.first;
    if (server.takeServer()) {
      // Signed in as someone else in this tab since: the server's account wins.
      if (fromServer && store.getState().auth.user?.id !== fromServer.user.id) dispatch(authActions.setAccount(fromServer));
      return;
    }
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
    // server is this mount's own; it never changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, signedOut, router, sendHttpRequest, dispatch, store]);

  if (user) return <>{children}</>;

  return (
    <div className="mx-auto w-full max-w-md p-6" aria-busy="true">
      {error ? <FormError message={error} /> : <p className="text-c14 text-c5b6b80">{dashboardContent.loadingAccount}</p>}
    </div>
  );
}
