import AuthFrame from "@/components/auth/AuthFrame";
import ClientProvider from "@/components/shared/ClientProvider";

export default function AuthLayout({ children }: LayoutProps<"/">) {
  return (
    <ClientProvider>
      <AuthFrame>{children}</AuthFrame>
    </ClientProvider>
  );
}
