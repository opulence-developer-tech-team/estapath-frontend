import AppLogo from "@/components/shared/AppLogo";

export default function AuthLayout({ children }: LayoutProps<"/">) {
  return (
    <main className="flex min-h-dvh flex-col items-center px-4 py-8 sm:py-12">
      <div className="mb-8">
        <AppLogo />
      </div>
      {children}
    </main>
  );
}
