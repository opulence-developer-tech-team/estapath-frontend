"use client";

import dynamic from "next/dynamic";

// Next puts not-found.tsx's scripts in every page, the public estate page
// too. Split here, the frames come only when a page isn't found (18 Part A3);
// the server still sends the whole page.
const SignedIn = dynamic(() => import("@/components/shared/NotFoundSignedIn"));
const SignedOut = dynamic(() => import("@/components/shared/NotFoundSignedOut"));

export default function NotFoundFrame({ signedIn }: { signedIn: boolean }) {
  return signedIn ? <SignedIn /> : <SignedOut />;
}
