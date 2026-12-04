import AppLogo from "@/components/shared/AppLogo";
import { sharedContent } from "@/resources/shared";
import { ChildrenProps } from "@/types/dashboard";

// Sign-in, sign-up and the other account pages. Desktop: a deep green panel
// beside the form. Phone: the logo above the form, nothing else to scroll.
export default function AuthFrame({ children }: ChildrenProps) {
  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
      <aside className="hidden flex-col justify-between bg-c134636 p-12 text-cffffff lg:flex">
        <AppLogo onDark />
        <div className="max-w-md">
          <p className="text-c30 font-inter-700 tracking-tight">{sharedContent.authPanelTitle}</p>
          <p className="mt-4 text-c18 text-cb9cdc4">{sharedContent.authPanelText}</p>
        </div>
        <p className="text-c14 text-cb9cdc4">{sharedContent.authPanelFooter}</p>
      </aside>
      <main className="flex flex-col items-center px-4 py-8 sm:py-12 lg:justify-center lg:px-12">
        <div className="mb-8 lg:hidden">
          <AppLogo />
        </div>
        {children}
      </main>
    </div>
  );
}
