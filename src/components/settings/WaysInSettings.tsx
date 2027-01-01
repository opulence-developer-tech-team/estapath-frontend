"use client";

import { useCallback, useEffect, useState } from "react";
import FirstPasswordForm from "@/components/settings/FirstPasswordForm";
import GoogleInSettings from "@/components/settings/GoogleInSettings";
import FormError from "@/components/shared/FormError";
import { Skeleton } from "@/components/shared/Skeleton";
import { AUTH_API } from "@/constants/auth";
import { useHttp } from "@/hooks/useHttp";
import { WaysIn } from "@/types/googleSignIn";
import { HttpMethod } from "@/utils/enum";

// How this person gets in (doc 19 §D6). Somebody with a password and no use
// for Google (a sales rep) sees nothing here.
export default function WaysInSettings() {
  const { error, sendHttpRequest } = useHttp();
  const [ways, setWays] = useState<WaysIn | null>(null);

  const load = useCallback(
    () =>
      void sendHttpRequest({
        requestConfig: { url: AUTH_API.WAYS_IN, method: HttpMethod.Get },
        successRes: (res) => setWays(res.data.data as WaysIn),
      }),
    [sendHttpRequest]
  );
  useEffect(load, [load]);

  if (!ways) return <div className="mb-6 max-w-2xl">{error ? <FormError message={error} /> : <Skeleton className="h-40 w-full" />}</div>;
  return (
    <>
      {!ways.hasPassword && <FirstPasswordForm onSet={load} />}
      {(ways.google || ways.googleOffered) && <GoogleInSettings ways={ways} onChanged={load} />}
    </>
  );
}
