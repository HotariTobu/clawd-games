import { expect, test } from "bun:test";
import { games } from "../src/shared/catalog";
import { pages } from "../scripts/lib/pages";
import { renderPage } from "../scripts/lib/render-page";
import { basePath } from "../scripts/lib/site";

const source =
  '<html><head><title>stale title</title><meta name="description" content="stale description"><link rel="canonical" href="https://stale.example/"><meta property="og:url" content="https://stale.example/"></head><body><nav id="game-grid"></nav></body></html>';

test("開発用の一覧リンクは公開先の設定なしで生成できる", () => {
  const html = renderPage(source, "index.html");
  for (const game of games) expect(html).toContain(`href="/games/${game.id}"`);
  expect(html).not.toContain('rel="canonical"');
  expect(html).not.toContain("stale");
});

test("公開先のパスは一覧リンク・canonical・共有情報で一致する", () => {
  for (const url of [
    undefined,
    "https://games.example",
    "https://games.example/clawd-games",
    "https://games.example/nested/games",
  ]) {
    const html = renderPage(source, "index.html", {
      published: true,
      siteURL: url,
    });
    for (const game of games)
      expect(html).toContain(`href="${basePath(url)}games/${game.id}/"`);
    expect(html).toContain(
      `property="og:image" content="${url ?? ""}/assets/social/cover.png"`,
    );
    for (const page of pages) {
      const rendered = renderPage(source, page.path, {
        published: true,
        siteURL: url,
      });
      expect(rendered).toContain(`<title>${page.title}</title>`);
      if (url) {
        expect(rendered).toContain(
          `rel="canonical" href="${url}${page.urlPath}"`,
        );
        expect(rendered).toContain(
          `property="og:url" content="${url}${page.urlPath}"`,
        );
      } else expect(rendered).not.toContain('rel="canonical"');
    }
  }
});

test("生成済みページを別の公開先へ再生成してもメタ情報を重複させない", () => {
  const first = renderPage(source, "index.html", {
    published: true,
    siteURL: "https://first.example",
  });
  const second = renderPage(first, "index.html", {
    published: true,
    siteURL: "https://second.example/games",
  });
  expect(second).not.toContain("https://first.example");
  for (const marker of [
    'rel="canonical"',
    'property="og:url"',
    'name="description"',
    'property="og:title"',
  ])
    expect(second.split(marker).length - 1).toBe(1);
});

test("未登録のページは生成しない", () => {
  expect(() => renderPage(source, "missing/index.html")).toThrow(
    "Unknown page",
  );
});
