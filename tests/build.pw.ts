import { expect } from "@playwright/test";
import { test } from "./fixtures";
import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { games } from "../src/shared/catalog";

test("公開ビルドはソースを保ち、古い出力を除去して公開情報を更新する", async ({
  request,
  baseURL,
}) => {
  const directory = process.env.CLAWD_TEST_PROJECT!;
  const pages = [
    "index.html",
    ...games.map((game) => `games/${game.id}/index.html`),
  ];
  expect(await Bun.file(join(directory, "dist", "obsolete.txt")).exists()).toBe(
    false,
  );
  const files = (
    await readdir(join(directory, "source-before"), {
      recursive: true,
      withFileTypes: true,
    })
  )
    .filter((entry) => entry.isFile())
    .map((entry) =>
      join(entry.parentPath, entry.name).slice(
        join(directory, "source-before").length + 1,
      ),
    )
    .sort();
  const after = (
    await readdir(join(directory, "src"), {
      recursive: true,
      withFileTypes: true,
    })
  )
    .filter((entry) => entry.isFile())
    .map((entry) =>
      join(entry.parentPath, entry.name).slice(
        join(directory, "src").length + 1,
      ),
    )
    .sort();
  expect(after, "Build must not add or delete source files").toEqual(files);
  for (const file of files)
    expect(
      (await readFile(join(directory, "src", file))).equals(
        await readFile(join(directory, "source-before", file)),
      ),
      file,
    ).toBe(true);
  expect(await Bun.file(join(directory, "dist/.nojekyll")).exists()).toBe(true);
  for (let i = 0; i < pages.length; i++) {
    const html = await Bun.file(join(directory, "dist", pages[i])).text();
    const publicPath = pages[i].replace(/index\.html$/, "");
    expect(html).toMatch(/<title>[^<]+<\/title>/);
    expect(html).toContain('name="twitter:card" content="summary_large_image"');
    expect(html).toContain(
      `rel="canonical" href="https://build.example/clawd-games/${publicPath}"`,
    );
    expect(html).toMatch(/<meta name="description" content="[^"]+"/);
    expect(html).toContain(
      'property="og:image" content="https://build.example/clawd-games/assets/social/cover.png"',
    );
    expect(html).not.toContain("stale title");
  }
  for (const path of pages) {
    const response = await request.get(
      `${baseURL}/${path.replace(/index\.html$/, "")}`,
    );
    expect(response.status(), path).toBe(200);
  }
  expect((await request.get(`${baseURL}/missing.js`)).status()).toBe(404);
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
});
