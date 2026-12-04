import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // A self-contained server for the Docker image (Dockerfile).
  output: "standalone",
  // Don't advertise the framework (X-Powered-By: Next.js).
  poweredByHeader: false,
  // Pages get their security headers from src/proxy.ts, which skips Next's
  // static files; these get nosniff here.
  async headers() {
    const nosniff = [{ key: "X-Content-Type-Options", value: "nosniff" }];
    return [
      { source: "/_next/static/:path*", headers: nosniff },
      { source: "/favicon.ico", headers: nosniff },
      // Self-hosted fonts (src/app/globals.css). Their names have no hash, so
      // a week rather than "immutable", in case a file is ever replaced.
      {
        source: "/assets/fonts/:path*",
        headers: [...nosniff, { key: "Cache-Control", value: "public, max-age=604800" }],
      },
    ];
  },
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
