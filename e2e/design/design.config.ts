import path from "node:path";
import { defineConfig, devices } from "@playwright/test";
import { WALKTHROUGH } from "../walkthrough/walkthrough.config";

// Design screenshots (P1-UI): the same screens at phone and desktop size,
// against the running Docker stack. DESIGN_SHOTS=before|after picks the folder
// and DESIGN_SET the design pass (p3-ui since P3-UI; p1-ui keeps P1-UI's shots).
//
//   DESIGN_SHOTS=after npm run design:shots
//   DESIGN_SET=ui-m DESIGN_SHOTS=before|after npm run design:shots
//   DESIGN_SET=ui-m/rollout DESIGN_SHOTS=before|after npm run design:shots (every screen)
//   DESIGN_SET=ui-m/auth npm run design:shots (the auth pages, UI-M C)
//   DESIGN_SET=5a DESIGN_SHOTS=after npm run design:shots (the Estapath AI screens, Phase 5a)
//   DESIGN_SET=estate-page DESIGN_SHOTS=after npm run design:shots (photos, video links, the estate page; 10 December)
//   DESIGN_SET=5b DESIGN_SHOTS=after npm run design:shots (house details and the import screens; 11 December)
//   DESIGN_SET=5c DESIGN_SHOTS=after npm run design:shots (reading a receipt; 14 December)
//   DESIGN_SET=design-c DESIGN_SHOTS=after npm run design:shots (doc 10 §8: skeleton, before-scripts and streamed states; 24 December)
//   DESIGN_SET=naira DESIGN_SHOTS=after npm run design:shots ("₦" in the system font: close-up and checks; 24 December)
//   DESIGN_SET=5d DESIGN_SHOTS=after npm run design:shots (WhatsApp chats and inspection notes, Phase 5d; 24 December)
//   DESIGN_SET=6 DESIGN_SHOTS=after npm run design:shots (Today and messages, Phase 6; 26 December)
//   DESIGN_SET=7 DESIGN_SHOTS=after npm run design:shots (Performance and the figures typed for earlier months, Phase 7; 27 December)
//   DESIGN_SET=7/today-row DESIGN_SHOTS=after npm run design:shots (Today's row after a visit, changed at the end of Phase 7; 28 December)
//   DESIGN_SET=7b DESIGN_SHOTS=after npm run design:shots (receipts, statements and group days, Phase 7b; 28 December)
//   DESIGN_SET=8.1 DESIGN_SHOTS=after npm run design:shots (removing a buyer's personal details, Phase 8.1; 29 December)
//   DESIGN_SET=8.1/waiting DESIGN_SHOTS=after npm run design:shots -- --project=phone (older money still waiting, on Home and Collections; 1 January 2027)
//   DESIGN_SET=8.2/built DESIGN_SHOTS=after npm run design:shots (a new company's first hour, Part 8.2; 2 January 2027; needs the test Google service)
export const DESIGN = {
  outDir: path.join(WALKTHROUGH.backendPath, "docs/design", process.env.DESIGN_SET || "p3-ui", process.env.DESIGN_SHOTS || "after"),
};

export default defineConfig({
  testDir: ".",
  // UI-M has its own five screens (uim.spec.ts), the logo its own sheet
  // (logo.spec.ts); every other set uses screens.spec.ts.
  testMatch: process.env.DESIGN_SET === "ui-m" ? /uim\.spec\.ts/ : process.env.DESIGN_SET === "logo" ? /logo\.spec\.ts/ : process.env.DESIGN_SET === "ui-m/auth" ? /auth\.spec\.ts/ : process.env.DESIGN_SET === "5a" ? /ai\.spec\.ts/ : process.env.DESIGN_SET === "estate-page" ? /estatePage\.spec\.ts/ : process.env.DESIGN_SET === "5b" ? /import\.spec\.ts/ : process.env.DESIGN_SET === "5c" ? /receipt\.spec\.ts/ : process.env.DESIGN_SET === "design-c" ? /designC\.spec\.ts/ : process.env.DESIGN_SET === "naira" ? /naira\.spec\.ts/ : process.env.DESIGN_SET === "5d" ? /chat\.spec\.ts/ : process.env.DESIGN_SET === "6" ? /today\.spec\.ts/ : process.env.DESIGN_SET === "7/today-row" ? /todayRow\.spec\.ts/ : process.env.DESIGN_SET === "8.2/built" ? /firstHour\.spec\.ts/ : process.env.DESIGN_SET === "8.1/waiting" ? /waiting\.spec\.ts/: process.env.DESIGN_SET === "8.1" ? /removal\.spec\.ts/ : process.env.DESIGN_SET === "7b" ? /papers\.spec\.ts/ : process.env.DESIGN_SET === "7" ? /performance\.spec\.ts/ : /screens\.spec\.ts/,
  workers: 1,
  retries: 0,
  // The hosted test database answers in seconds, not milliseconds.
  expect: { timeout: 20_000 },
  reporter: [["list"]],
  outputDir: path.resolve(__dirname, "../../test-results/design"),
  // A missing element fails in a minute, not at the end of the test.
  use: { baseURL: WALKTHROUGH.appUrl, actionTimeout: 60_000, ...devices["Desktop Chrome"] },
  projects: [
    { name: "phone", use: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true } },
    // UI-M: the rail's width class (640–1023 px).
    { name: "tablet", use: { viewport: { width: 800, height: 1100 } } },
    { name: "desktop", use: { viewport: { width: 1280, height: 800 } } },
  ],
});
