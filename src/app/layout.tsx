import type { Metadata, Viewport } from "next";
import { connection } from "next/server";
import { preload } from "react-dom";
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
  themeColor: "#1a5c48",
  colorScheme: "light",
  width: "device-width",
  initialScale: 1,
  // UI-M: the page reaches the screen's edges; the navigation bar and sheets
  // pad themselves by the safe-area insets (notches, home indicator).
  viewportFit: "cover",
};

// Every page is rendered per request, so each carries that request's CSP
// nonce (src/proxy.ts). A page prerendered at build time has no nonce, and
// the strict CSP would block its scripts. Hence no static shell anywhere.
export const instant = false;

// The main font file (Inter, Latin letters, every weight), fetched alongside
// the HTML instead of after the CSS is parsed (as in conversion-tool).
const MAIN_FONT = "/assets/fonts/Inter-latin.woff2";

export default async function RootLayout({ children }: LayoutProps<"/">) {
  await connection();
  preload(MAIN_FONT, { as: "font", type: "font/woff2", crossOrigin: "anonymous" });
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full flex flex-col">
        <ClientProvider>{children}</ClientProvider>
      </body>
    </html>
  );
}
