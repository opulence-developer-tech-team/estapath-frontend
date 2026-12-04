import type { MetadataRoute } from "next";
import { sharedContent } from "@/resources/shared";

// The app icon when Estapath is added to a phone's home screen. Icons are
// drawn from src/app/icon.svg by scripts/build-icons.mjs.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: sharedContent.appName,
    short_name: sharedContent.appName,
    description: sharedContent.appDescription,
    start_url: "/dashboard",
    display: "standalone",
    background_color: "#f4f6f5",
    theme_color: "#1a5c48",
    icons: [
      { src: "/assets/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/assets/icons/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
  };
}
