import type { Metadata, Viewport } from "next";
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

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full flex flex-col">
        <ClientProvider>{children}</ClientProvider>
      </body>
    </html>
  );
}
