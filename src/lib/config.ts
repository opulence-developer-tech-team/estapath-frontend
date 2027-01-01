import { AppEnvironment } from "@/utils/enum";

// Every setting the web app reads; nothing else touches process.env.
// NEXT_PUBLIC_ values are inlined into the bundle at build time.
const appConfig = {
  apiUrl: process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000",
  // The API as the web server reaches it (inside Docker: the api service).
  // Server-only: the public estate page is rendered on the server.
  apiInternalUrl: process.env.API_INTERNAL_URL || process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000",
  // This web app's own public address, for the preview of a shared link.
  // Read when the server runs, not when it is built.
  appUrl: process.env.APP_URL || "http://localhost:3000",
  isProduction: process.env.NODE_ENV === AppEnvironment.Production,
  // Doc 10 §8.6: how long the web server waits for a screen's data before
  // leaving it to the browser.
  serverReadTimeoutMs: 3000,
};

export default appConfig;
