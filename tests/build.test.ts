import { expect, test } from "bun:test";
import { runBrowser } from "./helpers/browser";
import { join } from "node:path";
import { rm } from "node:fs/promises";
import { games } from "../src/shared/catalog";
import { withProject } from "./helpers/project";

test("生成し直した素材で公開パスの全ゲームが動き、ビルドはソースを変えずにページ情報を更新する", async () => {
  await withProject(async (directory, run) => {
    for (const [output, script] of [
      ["src/games/stack/outlines.ts", "generate-stack-outlines.ts"],
      ["src/games/find/silhouettes.ts", "generate-find-silhouettes.ts"],
      ["src/assets/social/cover.png", "generate-cover.ts"],
    ]) {
      await rm(join(directory, output));
      await run(script);
    }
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
      const publicPath = pages[i].replace(/index\.html$/, "");
      expect(html).toMatch(/<title>[^<]+<\/title>/);
      expect(html).toContain(
        'name="twitter:card" content="summary_large_image"',
      );
      expect(html).toContain(
        `rel="canonical" href="https://build.example/clawd-games/${publicPath}"`,
      );
      expect(html).toMatch(/<meta name="description" content="[^"]+"/);
      expect(html).toContain(
        'property="og:image" content="https://build.example/clawd-games/assets/social/cover.png"',
      );
      expect(html).not.toContain("stale title");
    }
    const png = Buffer.from(
      await Bun.file(
        join(directory, "dist/assets/social/cover.png"),
      ).arrayBuffer(),
    );
    expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([1200, 630]);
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
      await runBrowser(`${server.url.origin}/clawd-games`, "/");
    } finally {
      await server.stop(true);
    }
  });
}, 180_000);
