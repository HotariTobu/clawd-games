import { projectPath } from "../scripts/lib/paths";
import { expect, test } from "bun:test";
import { games } from "../src/shared/catalog";
import { descriptions } from "../src/shared/metadata";

test("全ページに説明と共有情報を持ち、カバー画像は1200×630で出力する", async () => {
  for (const path of [
    "index.html",
    ...games.map((g) => `games/${g.id}/index.html`),
  ]) {
    const html = await Bun.file(projectPath(`src/${path}`)).text();
    expect(html).toMatch(/<title>[^<]+<\/title>/);
    expect(html).toMatch(/<meta name="description" content="[^"]{25,}"/);
    expect(html).toContain(
      'property="og:image" content="/assets/social/cover.png"',
    );
    expect(html).toContain('name="twitter:card" content="summary_large_image"');
    expect(html).not.toContain("example.com");
  }
  const png = Buffer.from(
    await Bun.file(projectPath("src/assets/social/cover.png")).arrayBuffer(),
  );
  expect(png.readUInt32BE(16)).toBe(1200);
  expect(png.readUInt32BE(20)).toBe(630);
  expect(Object.keys(descriptions).length).toBe(8);
});
test("トップのゲームリンクと再生アイコンはJSなしでも存在する", async () => {
  const html = await Bun.file(projectPath("src/index.html")).text();
  for (const game of games) expect(html).toContain(`href="/games/${game.id}"`);
  expect(html.match(/data-icon="play"/g)?.length).toBe(8);
  expect(html).not.toContain('src="./site/main.ts"');
});
