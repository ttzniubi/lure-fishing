import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "./tests/e2e",
  timeout: 45000,
  workers: 1,
  use: {
    baseURL: "http://127.0.0.1:4184",
    headless: true,
    launchOptions: {
      executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe",
      args: [
        "--use-angle=swiftshader",
        "--enable-unsafe-swiftshader",
        ...(process.env.SURVEY_LIVE_QA === "1" ? ["--no-proxy-server"] : []),
      ],
    },
    trace: "retain-on-failure",
  },
  webServer: {
    command:
      "node node_modules/vite/bin/vite.js preview --host 127.0.0.1 --port 4184",
    url: "http://127.0.0.1:4184",
    reuseExistingServer: true,
  },
  reporter: [["list"], ["html", { open: "never" }]],
});
