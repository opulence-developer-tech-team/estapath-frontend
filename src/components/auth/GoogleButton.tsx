"use client";

import { useEffect, useState } from "react";
import FormError from "@/components/shared/FormError";
import Spinner from "@/components/shared/Spinner";
import { AUTH_API } from "@/constants/auth";
import { useHttp } from "@/hooks/useHttp";
import { useHydrated } from "@/hooks/useHydrated";
import { googleContent } from "@/resources/googleSignIn";
import { GoogleButtonProps } from "@/types/googleSignIn";
import { GoogleOffer, HttpMethod } from "@/utils/enum";

// To Google's rules (doc 19 §D1): its own "G" and its own font, both served
// by us, black on white with its grey line. Nothing here comes from Google.
export default function GoogleButton({ offer, label, hint, redirectTo }: GoogleButtonProps) {
  const hydrated = useHydrated();
  const { isLoading, error, sendHttpRequest } = useHttp();
  const [leaving, setLeaving] = useState(false);

  // Back from Google's page shows this one as it was left.
  useEffect(() => {
    const shown = () => setLeaving(false);
    window.addEventListener("pageshow", shown);
    return () => window.removeEventListener("pageshow", shown);
  }, []);

  if (offer === GoogleOffer.None) return null;
  if (offer === GoogleOffer.OpenInBrowser) return <p className="text-center text-c14 text-c5b6b80">{googleContent.openInBrowser}</p>;

  const start = () =>
    sendHttpRequest({
      requestConfig: { url: AUTH_API.GOOGLE_START, method: HttpMethod.Post, body: redirectTo ? { redirectTo } : {} },
      successRes: (res) => {
        setLeaving(true);
        window.location.assign((res.data.data as { url: string }).url);
      },
    });
  const busy = isLoading || leaving;

  return (
    <div className="flex flex-col gap-2">
      <FormError message={error} />
      <button
        type="button"
        onClick={start}
        disabled={busy || !hydrated}
        aria-busy={busy}
        className="inline-flex h-12 w-full items-center justify-center gap-3 rounded-c12 border border-c747775 bg-cffffff px-4 text-c16 font-google-500 text-c1f1f1f transition-colors hover:bg-cf8fafc disabled:cursor-not-allowed"
      >
        {busy ? (
          <Spinner />
        ) : (
          // Lazy and low: otherwise React asks for it before the scripts, and on slow
          // 3G the page is usable half a second later (doc 19 §G3).
          // eslint-disable-next-line @next/next/no-img-element -- next/image adds an inline style, which the strict CSP blocks.
          <img src="/assets/brand/google-g.webp" alt="" width={20} height={20} loading="lazy" fetchPriority="low" />
        )}
        {label}
      </button>
      {hint && <p className="text-center text-c14 text-c5b6b80">{hint}</p>}
    </div>
  );
}
