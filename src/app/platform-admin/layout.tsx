import ClientProvider from "@/components/shared/ClientProvider";

// The platform console and its sign-in page share the client state.
export default function PlatformAdminLayout({ children }: LayoutProps<"/platform-admin">) {
  return <ClientProvider>{children}</ClientProvider>;
}
