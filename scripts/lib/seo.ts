import { unlink } from "node:fs/promises";
import { resolve } from "node:path";
import { pages } from "./pages";

export const pagePaths = pages.map(
  (page) => `/${page.path.replace(/index\.html$/, "")}`,
);

export function siteURL(value?: string): string | undefined {
  if (!value?.trim()) return;
  const url = new URL(value.trim());
  if (
    !["https:", "http:"].includes(url.protocol) ||
    url.username ||
    url.password ||
    url.search ||
    url.hash
  ) {
    throw new Error(
      "SITE_URL must be an HTTP(S) site URL, such as https://games.example.com",
    );
  }
  return url.href.replace(/\/$/, "");
}

function escape(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll('"', "&quot;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}

export function publicMetadata(
  html: string,
  path: string,
  siteURL?: string,
): string {
  html = html
    .replace(/\s*<link\b[^>]*rel="canonical"[^>]*>/g, "")
    .replace(/\s*<meta\b[^>]*property="og:url"[^>]*>/g, "");
  const image = escape(`${siteURL ?? ""}/assets/social/cover.png`);
  html = html.replace(
    /(<meta\b[^>]*(?:property="og:image"|name="twitter:image")\s+content=")[^"]*(")/g,
    (_, before, after) => `${before}${image}${after}`,
  );
  if (!siteURL) return html;
  const url = escape(`${siteURL}${path}`);
  return html.replace(
    "</head>",
    `  <link rel="canonical" href="${url}">\n  <meta property="og:url" content="${url}">\n</head>`,
  );
}

export async function finalizeSEO(directory: string, siteURL?: string) {
  for (const path of pagePaths) {
    const file = resolve(directory, `.${path}index.html`);
    await Bun.write(
      file,
      publicMetadata(await Bun.file(file).text(), path, siteURL),
    );
  }
  const sitemap = resolve(directory, "sitemap.xml");
  if (siteURL) {
    await Bun.write(
      sitemap,
      `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${pagePaths.map((path) => `  <url><loc>${escape(`${siteURL}${path}`)}</loc></url>`).join("\n")}\n</urlset>\n`,
    );
  } else {
    try {
      await unlink(sitemap);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
    }
  }
}
