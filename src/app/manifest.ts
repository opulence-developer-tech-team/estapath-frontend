import type { MetadataRoute } from "next";
import { sharedContent } from "@/resources/shared";

// The app icon when Estapath is added to a phone's home screen. Every icon is
// drawn from the logo's symbol by scripts/build-icons.mjs (see
// docs/design/logo/README.md in estapath-backend).
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: sharedContent.appName,
    short_name: sharedContent.appName,
    description: sharedContent.appDescription,
    start_url: "/dashboard",
    display: "standalone",
    background_color: "#f8fafc",
    theme_color: "#1a5c48",
    icons: [
      { src: "/assets/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/assets/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      // Full-bleed, the symbol inside the safe circle, for launchers that cut
      // icons to their own shape.
      { src: "/assets/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
