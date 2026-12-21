const { defineConfig, devices } = require("@playwright/test");

const PORT = Number(process.env.SSL_LAB_PORT || 9420);

/** Self-test for the Stable Selectors Lab fixtures: proves the fixture churns and replays as documented. */
module.exports = defineConfig({
  testDir: ".",
  testMatch: "*.spec.js",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  outputDir: "../../test-results/stable-selectors-lab/test-output",
  reporter: [["list"]],
  use: { baseURL: `http://127.0.0.1:${PORT}` },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    command: "node scripts/serve-stable-selectors-lab.js",
    cwd: require("path").resolve(__dirname, "../.."),
    url: `http://127.0.0.1:${PORT}/health`,
    reuseExistingServer: !process.env.CI,
    timeout: 30_000,
  },
});
