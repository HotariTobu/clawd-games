import { expect, test } from "bun:test";
import { runBrowser } from "./helpers/browser";
import { join } from "node:path";
import { games } from "../src/shared/catalog";
import { withProject } from "./helpers/project";

test("ビルドはソースを変えず、古い成果物を除いてページ情報を更新する", async () => {
  await withProject(async (directory, run) => {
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
      expect(html).toContain(
        `rel="canonical" href="https://build.example/clawd-games/${publicPath}"`,
      );
      expect(html).toMatch(/<meta name="description" content="[^"]+"/);
      expect(html).toContain(
        'property="og:image" content="https://build.example/clawd-games/assets/social/cover.png"',
      );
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
      await runBrowser(`${server.url.origin}/clawd-games`, "/");
    } finally {
      await server.stop(true);
    }
  });
}, 180_000);
