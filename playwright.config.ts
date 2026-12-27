import { defineConfig } from "@playwright/test";
import { resolve, join } from "node:path";
import { environment } from "./tests/helpers/diagnostics";

const root = resolve(process.env.ARTIFACT_DIR ?? "test-results");
export default defineConfig({
  testDir: "./tests",
  globalSetup: "./tests/setup.ts",
  outputDir: join(root, "results"),
  reporter: [
    ["list"],
    ...(process.env.CI ? [["github"] as [string]] : []),
    ["html", { outputFolder: join(root, "report"), open: "never" }],
  ],
  metadata: environment(),
  projects: [
    {
      name: "build",
      testMatch: /build\.pw\.ts$/,
      webServer: {
        command: [
          'cd "$CLAWD_TEST_PROJECT"',
          "bun scripts/generate-stack-outlines.ts",
          "bun scripts/generate-find-silhouettes.ts",
          "bun scripts/generate-cover.ts",
          "bun test tests/find.test.ts tests/stack-world.test.ts tests/stack-swing.test.ts",
          "cp -R src source-before",
          "bun scripts/build.ts",
          "bun node_modules/sirv-cli/bin.js public --host 127.0.0.1 --port 0 --no-logs --no-clear",
        ].join(" && "),
        wait: {
          stdout: /Local:\s+(?<clawd_test_origin>http:\/\/127\.0\.0\.1:\d+)/,
        },
        env: {
          SITE_URL: "https://build.example/clawd-games",
          HOST: "127.0.0.1",
          PORT: "0",
        },
        reuseExistingServer: false,
        stdout: "pipe",
        timeout: 120_000,
      },
    },
    { name: "artwork", testMatch: /\.artwork\.pw\.ts$/ },
    ...[
      [1440, 900],
      [390, 844],
      [320, 568],
      [844, 390],
      [667, 375],
    ].map(([width, height]) => ({
      name: `${width}x${height}`,
      testMatch: /browser\/.*\.pw\.ts$/,
      dependencies: ["build"],
      use: { viewport: { width, height } },
      grepInvert: /@touch/,
      ...(width === 1440 ? {} : { grep: /@layout/ }),
    })),
    {
      name: "touch",
      testMatch: /browser\/.*\.pw\.ts$/,
      dependencies: ["build"],
      use: {
        viewport: { width: 390, height: 844 },
        hasTouch: true,
        isMobile: true,
      },
      grep: /@touch/,
    },
  ],
  workers: 1,
  retries: 0,
  forbidOnly: !!process.env.CI,
  timeout: 30_000,
  globalTimeout: 600_000,
  use: {
    viewport: { width: 1000, height: 900 },
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    actionTimeout: 5000,
    navigationTimeout: 10_000,
  },
});
