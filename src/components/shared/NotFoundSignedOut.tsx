"use client";

import AuthFrame from "@/components/auth/AuthFrame";
import ClientProvider from "@/components/shared/ClientProvider";
import NotFoundMessage from "@/components/shared/NotFoundMessage";

// "Page not found" in the sign-in frame.
export default function NotFoundSignedOut() {
  return (
    <ClientProvider>
      <AuthFrame>
        <NotFoundMessage />
      </AuthFrame>
    </ClientProvider>
  );
}
