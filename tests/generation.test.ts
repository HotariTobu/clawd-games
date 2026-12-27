import { test } from "bun:test";
import { runBrowser } from "./helpers/browser";

test("輪郭生成・素材レイアウトをPlaywright Testで検証する", async () => {
  await runBrowser();
}, 180_000);
