import { test } from "bun:test";
import { runBrowser } from "./helpers/browser";

test("素材レイアウトをPlaywright Testで検証する", async () => {
  await runBrowser();
}, 180_000);
