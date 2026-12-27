import { expect, test } from "bun:test";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { finalizeSEO, pagePaths, siteURL } from "../scripts/lib/seo";

test("SITE_URLは未設定を許容し、HTTP(S)公開URLのみ受け付ける", () => {
  expect(siteURL()).toBeUndefined();
  expect(siteURL(" ")).toBeUndefined();
  expect(siteURL(" https://games.example.com/ ")).toBe(
    "https://games.example.com",
  );
  expect(siteURL("http://localhost:3000")).toBe("http://localhost:3000");
  for (const value of [
    "not-a-url",
    "ftp://example.com",
    "https://user:pass@example.com",
    "https://example.com/?q=a",
    "https://example.com/#hash",
  ]) {
    expect(() => siteURL(value)).toThrow();
  }
});

test("全ページの公開メタ情報・サイトマップを生成し、URL変更と未設定への切替も反映する", async () => {
  const directory = await mkdtemp(join(tmpdir(), "clawd-seo-"));
  try {
    for (const path of pagePaths) {
      await Bun.write(
        join(directory, `.${path}index.html`),
        '<!doctype html><html><head><title>fixture</title><meta property="og:image" content="/assets/social/cover.png"><meta name="twitter:image" content="/assets/social/cover.png"></head><body></body></html>',
      );
    }
    for (const origin of [
      "https://first.example",
      "https://second.example",
      "https://second.example/clawd-games",
    ]) {
      await finalizeSEO(directory, origin);
      const sitemap = await Bun.file(join(directory, "sitemap.xml")).text();
      expect(sitemap.match(/<loc>/g)?.length).toBe(pagePaths.length);
      for (const path of pagePaths) {
        const html = await Bun.file(
          join(directory, `.${path}index.html`),
        ).text();
        expect(html).toContain(`rel="canonical" href="${origin}${path}"`);
        expect(html).toContain(`property="og:url" content="${origin}${path}"`);
        expect(html).toContain(
          `property="og:image" content="${origin}/assets/social/cover.png"`,
        );
        expect(html).toContain(
          `name="twitter:image" content="${origin}/assets/social/cover.png"`,
        );
        expect(html.match(/rel="canonical"/g)?.length).toBe(1);
        expect(sitemap).toContain(`<loc>${origin}${path}</loc>`);
      }
    }
    await finalizeSEO(directory);
    expect(await Bun.file(join(directory, "sitemap.xml")).exists()).toBe(false);
    for (const path of pagePaths) {
      const html = await Bun.file(join(directory, `.${path}index.html`)).text();
      expect(html).not.toContain('rel="canonical"');
      expect(html).not.toContain('property="og:url"');
      expect(html).not.toContain("https://second.example");
      expect(html).toContain(
        'property="og:image" content="/assets/social/cover.png"',
      );
    }
  } finally {
    await rm(directory, { recursive: true });
  }
});
