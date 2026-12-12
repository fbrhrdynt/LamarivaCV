import { defineConfig } from "@playwright/test";
import chromium from "@sparticuz/chromium";
export default defineConfig({
  testDir: "tests/e2e",
  workers: 1,
  timeout: 90000,
  reporter: [["list"], ["html", { open: "never" }]],
  use: {
    baseURL: process.env.QA_ORIGIN ?? "http://127.0.0.1:3035",
    actionTimeout: 10000,
    trace: "retain-on-failure",
    launchOptions: {
      executablePath: await chromium.executablePath(),
      args: chromium.args.filter(
        (arg) => !["--disable-web-security", "--single-process"].includes(arg),
      ),
      headless: true,
    },
  },
});
