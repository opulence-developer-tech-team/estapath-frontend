import type { Metadata } from "next";
import { Suspense } from "react";
import SignInForm from "@/components/auth/SignInForm";
import { ROUTES } from "@/constants/auth";
import { googleOffer } from "@/lib/googleOffer";
import { linkPreview } from "@/lib/linkPreview";
import { signInContent } from "@/resources/auth";

export const metadata: Metadata = { title: signInContent.title, ...linkPreview(signInContent.linkTitle, ROUTES.SIGN_IN) };

// The form reads the query string, so it renders inside Suspense.
export default async function Page() {
  const offer = await googleOffer();
  return (
    // UI-M screen (touch targets and spacing; docs/design/ui-m in the backend repo).
    <div data-ui-m className="contents">
      <Suspense fallback={null}>
        <SignInForm google={offer} />
      </Suspense>
    </div>
  );
}
