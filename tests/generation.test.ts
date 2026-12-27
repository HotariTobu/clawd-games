import { expect, test } from "bun:test";
import { join } from "node:path";
import { rm } from "node:fs/promises";
import { withProject } from "./helpers/project";

test("輪郭生成は既存の出力なしで同じ結果を再生成する", async () => {
  await withProject(async (directory, run) => {
    for (const [script, output] of [
      ["generate-stack-outlines.ts", "src/games/stack/outlines.ts"],
      ["generate-find-silhouettes.ts", "src/games/find/silhouettes.ts"],
    ]) {
      const file = join(directory, output);
      const expected = await Bun.file(file).text();
      await rm(file);
      await run(script);
      expect(await Bun.file(file).text()).toBe(expected);
    }
  });
}, 30_000);
