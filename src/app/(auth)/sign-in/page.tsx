import type { Metadata } from "next";
import { Suspense } from "react";
import SignInForm from "@/components/auth/SignInForm";

export const metadata: Metadata = { title: "Sign in" };

// The form reads the query string, so it renders inside Suspense.
export default function Page() {
  return (
    // UI-M screen (touch targets and spacing; docs/design/ui-m in the backend repo).
    <div data-ui-m className="contents">
      <Suspense fallback={null}>
        <SignInForm />
      </Suspense>
    </div>
  );
}
