import type { Metadata } from "next";
import AuthFrame from "@/components/auth/AuthFrame";
import PlatformLoginForm from "@/components/platform/PlatformLoginForm";

export const metadata: Metadata = { title: "Platform sign-in" };

export default function Page() {
  return (
    <AuthFrame staff>
      <PlatformLoginForm />
    </AuthFrame>
  );
}
