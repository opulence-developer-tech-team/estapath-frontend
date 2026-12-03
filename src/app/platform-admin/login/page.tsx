import type { Metadata } from "next";
import AppLogo from "@/components/shared/AppLogo";
import PlatformLoginForm from "@/components/platform/PlatformLoginForm";

export const metadata: Metadata = { title: "Platform sign-in" };

export default function Page() {
  return (
    <main className="flex min-h-dvh flex-col items-center px-4 py-8 sm:py-12">
      <div className="mb-8">
        <AppLogo />
      </div>
      <PlatformLoginForm />
    </main>
  );
}
