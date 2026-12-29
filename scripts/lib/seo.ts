import { unlink } from "node:fs/promises";
import { resolve } from "node:path";
import { pages } from "./pages";

export { siteURL } from "./site";
import { escapeHTML } from "./site";
import { publicMetadata } from "./render-page";

export const pagePaths = pages.map((page) => page.urlPath);

export async function finalizeSEO(directory: string, siteURL?: string) {
  for (const page of pages) {
    const file = resolve(directory, page.path);
    await Bun.write(
      file,
      publicMetadata(await Bun.file(file).text(), page.urlPath, siteURL),
    );
  }
  await writeSitemap(directory, siteURL);
}

export async function writeSitemap(directory: string, siteURL?: string) {
  const sitemap = resolve(directory, "sitemap.xml");
  if (siteURL) {
    await Bun.write(
      sitemap,
      `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${pagePaths.map((path) => `  <url><loc>${escapeHTML(`${siteURL}${path}`)}</loc></url>`).join("\n")}\n</urlset>\n`,
    );
  } else {
    try {
      await unlink(sitemap);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
    }
  }
}
