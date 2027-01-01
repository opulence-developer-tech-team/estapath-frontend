import { defineConfig, devices } from "@playwright/test";

// End-to-end tests against the real API: the backend's in-memory server
// (npm run dev:memory in estapath-backend, demo data seeded, emails kept in
// memory) and a production build of this app, on their own ports so they
// don't clash with a dev session. Phone-sized viewport: most users are on
// phones.
const BACKEND_PATH = process.env.BACKEND_PATH || "../estapath-backend";
export const E2E = {
  apiUrl: "http://localhost:4100",
  appUrl: "http://localhost:3100",
  seedPassword: "E2e!Passw0rd",
};

export default defineConfig({
  testDir: "./e2e",
  // The phase walkthroughs run against the Docker stack with their own config.
  testIgnore: ["walkthrough/**", "design/**", "perf/**"],
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 60_000,
  reporter: [["list"]],
  use: {
    baseURL: E2E.appUrl,
    viewport: { width: 390, height: 844 },
    trace: "retain-on-failure",
  },
  projects: [{ name: "mobile-chromium", use: { ...devices["Desktop Chrome"], viewport: { width: 390, height: 844 } } }],
  webServer: [
    {
      command: `npm --prefix ${BACKEND_PATH} run dev:memory`,
      url: `${E2E.apiUrl}/api/v1/health`,
      timeout: 120_000,
      reuseExistingServer: false,
      env: {
        PORT: "4100",
        APP_URL: E2E.appUrl,
        // 3105: serverData.spec's second web server (its API down for the
        // web server); the browser still reads from this API.
        CORS_ORIGIN: `${E2E.appUrl},http://localhost:3105`,
        API_URL: E2E.apiUrl,
        SHORT_LINK_URL: `${E2E.apiUrl}/l`,
        SEED_PASSWORD: E2E.seedPassword,
        LOG_LEVEL: "warn",
      },
    },
    {
      // A production build, as users get it: some behaviour differs from
      // `next dev` (a page's redirect, the strict CSP), and only this catches it.
      command: "npx next build && npx next start -p 3100",
      url: E2E.appUrl + "/sign-in",
      timeout: 600_000,
      reuseExistingServer: false,
      env: { NEXT_PUBLIC_API_URL: E2E.apiUrl, APP_URL: E2E.appUrl },
    },
  ],
});
