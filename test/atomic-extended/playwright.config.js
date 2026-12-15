const { defineConfig, devices } = require("@playwright/test");

const PORT = Number(process.env.ATOMIC_EXTENDED_PORT || 9410);

module.exports = defineConfig({
  testDir: ".",
  testMatch: "index.spec.js",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  workers: process.env.CI ? 4 : undefined,
  outputDir: "../../test-results/atomic-extended/test-output",
  reporter: [
    ["list"],
    ["json", { outputFile: "../../test-results/atomic-extended/results.json" }],
    [
      "html",
      {
        open: "never",
        outputFolder: "../../test-results/atomic-extended-report",
      },
    ],
  ],
  use: {
    baseURL: `http://127.0.0.1:${PORT}`,
    screenshot: "only-on-failure",
    trace: "on-first-retry",
  },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
    },
  ],
  webServer: {
    command: "node scripts/serve-extended-atomic.js",
    cwd: require("path").resolve(__dirname, "../.."),
    url: `http://127.0.0.1:${PORT}/health`,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});
