import { existsSync } from "node:fs";
import { defineConfig, devices } from "@playwright/test";

if (existsSync(".env.local")) process.loadEnvFile(".env.local");
const chromium = "/opt/pw-browsers/chromium";

export default defineConfig({
  testDir: "e2e",
  workers: 1,
  use: {
    ...devices["Pixel 7"],
    baseURL: "http://127.0.0.1:3000",
    locale: "it-IT",
    launchOptions: existsSync(chromium) ? { executablePath: chromium } : {},
  },
  webServer: { command: "npm run start", url: "http://127.0.0.1:3000/entra", reuseExistingServer: false },
});
