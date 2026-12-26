import { expect, test } from "bun:test";
import { projectPath, root } from "../scripts/lib/paths";

// Use an isolated server so the suite never relies on a running development session.
test("browser game cycles, keyboard focus and reset regressions", async () => {
  const server = Bun.spawn(
    [
      process.execPath,
      "--hot",
      projectPath("src/index.html"),
      projectPath("src/games/*/index.html"),
      "--port",
      "0",
    ],
    {
      cwd: root,
      env: { ...process.env, PORT: "0" },
      stdout: "pipe",
      stderr: "inherit",
    },
  );
  const reader = server.stdout.getReader();
  try {
    let output = "",
      url: string | undefined;
    while (!url) {
      const { value, done } = await reader.read();
      if (done) throw new Error(`Browser test server exited: ${output}`);
      output += new TextDecoder().decode(value);
      url = output.match(/http:\/\/[^\s]+/)?.[0];
    }
    const browser = Bun.spawn(
      [process.execPath, projectPath("tests/play-browser.ts")],
      {
        // Run outside the project root to catch relative script and asset paths.
        cwd: import.meta.dir,
        env: { ...process.env, BASE_URL: url.replace(/\/$/, "") },
        stdout: "inherit",
        stderr: "inherit",
      },
    );
    try {
      expect(await browser.exited).toBe(0);
    } finally {
      browser.kill();
    }
  } finally {
    reader.releaseLock();
    server.kill();
    await server.exited;
  }
}, 180_000);
