import { expect } from "bun:test";
import { projectPath } from "../../scripts/lib/paths";

export async function runBrowser(baseURL: string, pageSuffix = "") {
  const child = Bun.spawn(
    [process.execPath, projectPath("tests/play-browser.ts")],
    {
      // Catch script and asset paths that accidentally depend on the project root.
      cwd: import.meta.dir,
      env: {
        ...process.env,
        BASE_URL: baseURL.replace(/\/$/, ""),
        PAGE_SUFFIX: pageSuffix,
      },
      stdout: "inherit",
      stderr: "inherit",
    },
  );
  try {
    expect(await child.exited).toBe(0);
  } finally {
    child.kill();
    await child.exited;
  }
}
