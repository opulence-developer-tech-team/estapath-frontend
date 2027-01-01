import type { Metadata } from "next";
import { Suspense } from "react";
import SignUpForm from "@/components/auth/SignUpForm";
import { ROUTES } from "@/constants/auth";
import { googleOffer } from "@/lib/googleOffer";
import { linkPreview } from "@/lib/linkPreview";
import { signUpContent } from "@/resources/auth";

export const metadata: Metadata = { title: "Create account", ...linkPreview(signUpContent.title, ROUTES.SIGN_UP) };

// The form reads the query string, so it renders inside Suspense.
export default async function Page() {
  const offer = await googleOffer();
  return (
    <Suspense fallback={null}>
      <SignUpForm google={offer} />
    </Suspense>
  );
}
