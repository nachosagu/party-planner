import { defineConfig, devices } from "@playwright/test";

// Needs the local Supabase stack (npm run db:start). Uses the dev server on port 3200 if it is already running.
export default defineConfig({
  testDir: "e2e",
  fullyParallel: true,
  workers: 3,
  reporter: "list",
  use: {
    baseURL: "http://localhost:3200",
    trace: "retain-on-failure",
    // The app is in Spanish until someone chooses English. Most tests read it in English.
    storageState: {
      cookies: [
        { name: "language", value: "en", domain: "localhost", path: "/", expires: -1, httpOnly: false, secure: false, sameSite: "Lax" },
      ],
      origins: [],
    },
  },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
    {
      name: "mobile",
      testIgnore: "**/*-data.spec.ts",
      use: { ...devices["Desktop Chrome"], viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true },
    },
  ],
  webServer: { command: "npm run dev", url: "http://localhost:3200/login", reuseExistingServer: true },
});
