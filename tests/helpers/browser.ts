import { runBun } from "./process";
import { projectPath } from "../../scripts/lib/paths";

export async function runBrowser(
  baseURL?: string,
  pageSuffix = "",
  target = baseURL ? "built" : "artwork",
) {
  await runBun(
    [
      "--bun",
      "x",
      "--no-install",
      "playwright",
      "test",
      "--config",
      projectPath("tests/playwright.config.ts"),
    ],
    {
      cwd: projectPath(),
      env: {
        CLAWD_BUN: process.execPath,
        BASE_URL: baseURL,
        PAGE_SUFFIX: pageSuffix,
        PW_TARGET: target,
      },
      timeoutMs: 160_000,
    },
  );
}
