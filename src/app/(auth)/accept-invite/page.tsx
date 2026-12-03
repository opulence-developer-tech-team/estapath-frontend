import type { Metadata } from "next";
import { Suspense } from "react";
import AcceptInviteForm from "@/components/auth/AcceptInviteForm";

export const metadata: Metadata = { title: "Join your team" };

// The form reads the query string, so it renders inside Suspense.
export default function Page() {
  return (
    <Suspense fallback={null}>
      <AcceptInviteForm />
    </Suspense>
  );
}
