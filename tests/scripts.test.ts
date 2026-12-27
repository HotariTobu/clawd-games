import { expect, test } from "bun:test";
import { projectPath, root } from "../scripts/lib/paths";

test("スクリプトの入出力先は作業ディレクトリに依存しない", () => {
  expect(projectPath("index.html")).toBe(`${root}/index.html`);
  expect(projectPath("src/assets", "social", "cover.png")).toBe(
    `${root}/src/assets/social/cover.png`,
  );
});

test("ページ生成モジュールはimportだけではファイルを更新しない", async () => {
  const child = Bun.spawn(
    [
      process.execPath,
      "-e",
      `Bun.write = () => { throw new Error("import must not write files"); }; await import(${JSON.stringify(projectPath("scripts/generate-site.ts"))})`,
    ],
    {
      cwd: import.meta.dir,
      stdout: "pipe",
      stderr: "pipe",
    },
  );
  const error = await new Response(child.stderr).text();
  expect(await child.exited, error).toBe(0);
});
