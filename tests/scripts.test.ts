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

test("ビルドはソースを変えず、古い成果物を除いてページ情報を更新する", async () => {
  const { cp, mkdtemp, rm, symlink } = await import("node:fs/promises");
  const { tmpdir } = await import("node:os");
  const { join } = await import("node:path");
  const { games } = await import("../src/shared/catalog");
  const directory = await mkdtemp(join(tmpdir(), "clawd-scripts-test-"));
  const run = async (script: string) => {
    const child = Bun.spawn(
      [process.execPath, join(directory, "scripts", script)],
      {
        cwd: directory,
        env: { ...process.env, SITE_URL: "https://build.example/clawd-games" },
        stdout: "pipe",
        stderr: "pipe",
      },
    );
    const [output, error] = await Promise.all([
      new Response(child.stdout).text(),
      new Response(child.stderr).text(),
    ]);
    expect(await child.exited, output + error).toBe(0);
  };
  try {
    for (const name of ["scripts", "src", "package.json"]) {
      await cp(projectPath(name), join(directory, name), { recursive: true });
    }
    await symlink(
      projectPath("node_modules"),
      join(directory, "node_modules"),
      "dir",
    );
    const pages = [
      "index.html",
      ...games.map((game) => `games/${game.id}/index.html`),
    ];
    const home = join(directory, "src/index.html");
    await Bun.write(
      home,
      (await Bun.file(home).text())
        .replace(/<title>.*?<\/title>/, "<title>stale title</title>")
        .replace(
          /<nav id="game-grid"[\s\S]*?<\/nav>/,
          '<nav id="game-grid"></nav>',
        ),
    );
    const before = await Promise.all(
      pages.map((path) => Bun.file(join(directory, "src", path)).text()),
    );
    await Bun.write(join(directory, "dist", "obsolete.txt"), "old output");
    await run("build.ts");
    expect(
      await Bun.file(join(directory, "dist", "obsolete.txt")).exists(),
    ).toBe(false);
    for (let i = 0; i < pages.length; i++) {
      expect(await Bun.file(join(directory, "src", pages[i])).text()).toBe(
        before[i],
      );
      const html = await Bun.file(join(directory, "dist", pages[i])).text();
      expect(html).toContain('rel="canonical"');
      expect(html).not.toContain("stale title");
    }
    const builtHome = await Bun.file(
      join(directory, "dist", "index.html"),
    ).text();
    for (const game of games)
      expect(builtHome).toContain(`href="/clawd-games/games/${game.id}/"`);
    const server = Bun.serve({
      hostname: "127.0.0.1",
      port: 0,
      async fetch(request) {
        const url = new URL(request.url);
        if (!url.pathname.startsWith("/clawd-games/"))
          return new Response("Not found", { status: 404 });
        const path = url.pathname.slice("/clawd-games/".length);
        const file = Bun.file(
          join(
            directory,
            "dist",
            path + (path.endsWith("/") || !path ? "index.html" : ""),
          ),
        );
        return (await file.exists())
          ? new Response(file)
          : new Response("Not found", { status: 404 });
      },
    });
    try {
      const browser = Bun.spawn(
        [process.execPath, projectPath("tests/play-browser.ts")],
        {
          cwd: root,
          env: {
            ...process.env,
            BASE_URL: `${server.url.origin}/clawd-games`,
            PAGE_SUFFIX: "/",
          },
          stdout: "inherit",
          stderr: "inherit",
        },
      );
      expect(await browser.exited).toBe(0);
    } finally {
      await server.stop(true);
    }
    for (const [script, output] of [
      ["generate-stack-shapes.ts", "src/games/stack/outlines.ts"],
      ["generate-find-silhouettes.ts", "src/games/find/silhouettes.ts"],
    ]) {
      const file = join(directory, output);
      const expected = await Bun.file(file).text();
      await rm(file);
      await run(script);
      expect(await Bun.file(file).text()).toBe(expected);
    }
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
}, 180_000);

test("カバーはゲーム数が変わっても画像が画面内に収まる", async () => {
  const { chromium } = await import("@playwright/test");
  const { coverHTML } = await import("../scripts/lib/cover");
  const browser = await chromium.launch({ headless: true });
  try {
    const page = await browser.newPage({
      viewport: { width: 1200, height: 630 },
    });
    const png = Buffer.from(
      await Bun.file(projectPath("src/assets/clawd/clawd.png")).arrayBuffer(),
    ).toString("base64");
    for (const count of [0, 1, 2, 8, 9, 16, 32]) {
      await page.setContent(
        coverHTML(Array(count).fill(`data:image/png;base64,${png}`)),
      );
      expect(await page.locator(".tile").count()).toBe(count);
      expect(
        await page.locator(".tile").evaluateAll((tiles) =>
          tiles.every((tile) => {
            const rect = tile.getBoundingClientRect();
            const image = tile.querySelector("img")!;
            return (
              rect.left >= 0 &&
              rect.right <= innerWidth &&
              rect.top >= 0 &&
              rect.bottom <= innerHeight &&
              image.clientWidth > 0 &&
              image.clientHeight > 0 &&
              image.clientWidth <= tile.clientWidth &&
              image.clientHeight <= tile.clientHeight &&
              !(tile as HTMLElement).style.background.includes("undefined")
            );
          }),
        ),
      ).toBe(true);
    }
  } finally {
    await browser.close();
  }
}, 30_000);
