import type { Metadata, Viewport } from "next";
import { connection } from "next/server";
import "./globals.css";
import ClientProvider from "@/components/shared/ClientProvider";
import { sharedContent } from "@/resources/shared";

export const metadata: Metadata = {
  title: {
    default: sharedContent.appName,
    template: `%s | ${sharedContent.appName}`,
  },
  description: sharedContent.appDescription,
  // A signed-in business tool: nothing here is for search engines.
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  themeColor: "#0f766e",
  colorScheme: "light",
  width: "device-width",
  initialScale: 1,
};

// Every page is rendered per request, so each carries that request's CSP
// nonce (src/proxy.ts). A page prerendered at build time has no nonce, and
// the strict CSP would block its scripts. Hence no static shell anywhere.
export const instant = false;

export default async function RootLayout({ children }: LayoutProps<"/">) {
  await connection();
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full flex flex-col">
        <ClientProvider>{children}</ClientProvider>
      </body>
    </html>
  );
}
