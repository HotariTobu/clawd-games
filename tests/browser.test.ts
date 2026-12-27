import { test } from "bun:test";
import { projectPath, root } from "../scripts/lib/paths";
import { runBrowser } from "./helpers/browser";

// Use an isolated server so the suite never relies on a running development session.
test("開発サーバーで全ブラウザシナリオの操作・状態遷移・表示を検証する", async () => {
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
    await runBrowser(url);
  } finally {
    reader.releaseLock();
    server.kill();
    await server.exited;
  }
}, 180_000);
