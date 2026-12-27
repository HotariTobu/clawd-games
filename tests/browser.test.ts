import { test } from "bun:test";
import { runBrowser } from "./helpers/browser";

test("開発サーバーで全ブラウザシナリオの操作・状態遷移・表示を検証する", async () => {
  await runBrowser(undefined, "", "development");
}, 180_000);
