import { defineConfig } from "@playwright/test";

const customChromium = process.env.CHROMIUM_PATH;
const browserArgs = process.env.E2E_NO_WEBGL
  ? ["--disable-webgl"]
  : customChromium
    ? [
        "--in-process-gpu",
        "--no-zygote",
        "--use-gl=angle",
        "--use-angle=swiftshader",
        "--enable-unsafe-swiftshader",
      ]
    : [];

export default defineConfig({
  testDir: "./tests",
  testMatch: "**/*.spec.js",
  fullyParallel: false,
  workers: 1,
  use: {
    baseURL: "http://127.0.0.1:3000",
    viewport: { width: 1440, height: 1000 },
    launchOptions: {
      ...(customChromium ? { executablePath: customChromium } : {}),
      args: [
        "--disable-dev-shm-usage",
        ...browserArgs,
        ...(customChromium ? ["--no-sandbox"] : []),
      ],
    },
    trace: "retain-on-failure",
  },
  webServer: {
    command: process.env.PWA_TEST ? "npm start" : "npm run dev",
    url: "http://127.0.0.1:3000",
    reuseExistingServer: !process.env.CI,
    timeout: 60000,
  },
});
