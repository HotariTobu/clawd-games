import { defineConfig } from "@playwright/test";
import { resolve, join } from "node:path";
import { root as projectRoot } from "../scripts/lib/paths";
import { environment } from "./helpers/diagnostics";

const target = process.env.PW_TARGET ?? "development";
const root = resolve(process.env.ARTIFACT_DIR ?? "test-results");
export default defineConfig({
  testDir: ".",
  testMatch: target === "artwork" ? /\.artwork\.pw\.ts$/ : /games\.pw\.ts$/,
  outputDir: join(root, target, "results"),
  reporter: [
    ["list"],
    ...(process.env.CI ? [["github"] as [string]] : []),
    ["html", { outputFolder: join(root, target, "report"), open: "never" }],
  ],
  metadata: {
    ...environment(),
    target,
    pageSuffix: process.env.PAGE_SUFFIX ?? "",
  },
  webServer:
    target === "development"
      ? {
          command: `${JSON.stringify(process.env.CLAWD_BUN ?? "bun")} --hot src/index.html 'src/games/*/index.html' --port 0`,
          cwd: projectRoot,
          wait: { stdout: /(?<base_url>http:\/\/localhost:\d+)\// },
          timeout: 15_000,
          stdout: "pipe",
          stderr: "pipe",
        }
      : undefined,
  projects:
    target === "artwork"
      ? [{ name: "artwork" }]
      : [
          ...[
            [1440, 900],
            [390, 844],
            [320, 568],
            [844, 390],
            [667, 375],
          ].map(([width, height]) => ({
            name: `${width}x${height}`,
            use: { viewport: { width, height } },
            grepInvert: /@touch/,
            ...(width === 1440 ? {} : { grep: /@layout/ }),
          })),
          {
            name: "touch",
            use: { viewport: { width: 390, height: 844 } },
            grep: /@touch/,
          },
        ],
  workers: 1,
  retries: 0,
  forbidOnly: !!process.env.CI,
  timeout: 30_000,
  use: {
    baseURL: process.env.BASE_URL,
    viewport: { width: 1000, height: 900 },
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    actionTimeout: 5000,
    navigationTimeout: 10_000,
  },
});
