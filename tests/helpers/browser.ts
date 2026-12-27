import { environment } from "./diagnostics";
import { projectPath } from "../../scripts/lib/paths";

export async function runBrowser(baseURL: string, pageSuffix = "") {
  console.log(
    `[browser] START base=${baseURL} suffix=${JSON.stringify(pageSuffix)} environment=${JSON.stringify(environment())}`,
  );
  const started = performance.now();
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
      timeout: 160_000,
    },
  );
  try {
    const code = await child.exited;
    const elapsed = Math.round(performance.now() - started);
    if (code !== 0)
      throw new Error(
        `[browser] FAIL base=${baseURL} exit=${code} signal=${child.signalCode} elapsed=${elapsed}ms`,
      );
    console.log(`[browser] PASS base=${baseURL} (${elapsed}ms)`);
  } finally {
    child.kill();
    await child.exited;
  }
}
