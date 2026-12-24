import { defineConfig } from "@playwright/test";
import { revision } from "./tests/revision.ts";

process.env.PLAYWRIGHT_JUNIT_SUITE_ID ??= revision;
process.env.PLAYWRIGHT_JUNIT_SUITE_NAME ??= "ikuma.cloud Playwright";

const baseURL = "http://127.0.0.1:4173";

export default defineConfig({
  testDir: "./tests",
  forbidOnly: !!process.env.CI,
  reporter: [
    ["list"],
    ["junit", { outputFile: "reports/playwright/junit.xml" }],
    [
      "html",
      {
        outputFolder: "reports/playwright/html",
        open: "never",
        title: `ikuma.cloud Playwright (${revision})`,
      },
    ],
  ],
  use: { baseURL },
  webServer: {
    command: "vite preview --host 127.0.0.1 --port 4173 --strictPort",
    url: baseURL,
  },
});
