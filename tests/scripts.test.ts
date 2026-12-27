import { expect, test } from "bun:test";
import { projectPath, root } from "../scripts/lib/paths";

test("スクリプトの入出力先は作業ディレクトリに依存しない", () => {
  expect(projectPath("index.html")).toBe(`${root}/index.html`);
  expect(projectPath("src/assets", "social", "cover.png")).toBe(
    `${root}/src/assets/social/cover.png`,
  );
});

for (const script of [
  "generate-site.ts",
  "generate-cover.ts",
  "generate-find-silhouettes.ts",
  "generate-stack-outlines.ts",
]) {
  test(`${script}はimportだけでは生成処理を実行しない`, async () => {
    const child = Bun.spawn(
      [
        process.execPath,
        "-e",
        `
      const { chromium } = await import("@playwright/test");
      chromium.launch = () => { throw new Error("import must not launch a browser"); };
      Bun.write = () => { throw new Error("import must not write files"); };
      await import(${JSON.stringify(projectPath("scripts", script))});
    `,
      ],
      { cwd: import.meta.dir, stdout: "pipe", stderr: "pipe" },
    );
    const [output, error] = await Promise.all([
      new Response(child.stdout).text(),
      new Response(child.stderr).text(),
    ]);
    expect(await child.exited, output + error).toBe(0);
  });
}
