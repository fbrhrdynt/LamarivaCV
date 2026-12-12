import { defineConfig, devices } from "@playwright/test";
export default defineConfig({
  outputDir: ".private/jobs-integration/webkit-results",
  testDir: "tests/e2e",
  testMatch: "jobs-v21.spec.ts",
  workers: 1,
  timeout: 90000,
  reporter: [["list"]],
  use: {
    ...devices["iPhone 13"],
    baseURL: process.env.QA_ORIGIN ?? "http://127.0.0.1:3035",
    headless: true,
    launchOptions: { executablePath: process.env.LAMARIVA_WEBKIT_EXECUTABLE },
  },
});
