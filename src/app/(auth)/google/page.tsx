import type { Metadata } from "next";
import { Suspense } from "react";
import GoogleFinish from "@/components/auth/GoogleFinish";
import { googleOffer } from "@/lib/googleOffer";
import { googleContent } from "@/resources/googleSignIn";

export const metadata: Metadata = { title: googleContent.title };

// The sign-in form it may show reads the query string, hence Suspense.
export default async function Page() {
  const offer = await googleOffer();
  return (
    <div data-ui-m className="contents">
      <Suspense fallback={null}>
        <GoogleFinish offer={offer} />
      </Suspense>
    </div>
  );
}
