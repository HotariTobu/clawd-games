import { icon } from "../../src/shared/icons";
import { gamePages, pages } from "./pages";
import { basePath, escapeHTML } from "./site";

export function renderPage(
  html: string,
  path: string,
  options: { published?: boolean; siteURL?: string } = {},
): string {
  const page = pages.find((page) => page.path === path);
  if (!page) throw new Error(`Unknown page: ${path}`);
  html = html.replace(
    /\s*<!-- sharing:start -->[\s\S]*?<!-- sharing:end -->/,
    "",
  );
  html = html.replace(/\s*<meta name="description"[^>]*>/, "");
  html = html.replace(
    /<title>.*?<\/title>/,
    `<title>${page.title}</title>\n  <meta name="description" content="${page.description}">\n  <!-- sharing:start -->
  <meta property="og:type" content="website">
  <meta property="og:locale" content="ja_JP">
  <meta property="og:site_name" content="Clawd Games">
  <meta property="og:title" content="${page.title}">
  <meta property="og:description" content="${page.description}">
  <meta property="og:image" content="/assets/social/cover.png">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta property="og:image:alt" content="さまざまな姿のClawd">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${page.title}">
  <meta name="twitter:description" content="${page.description}">
  <meta name="twitter:image" content="/assets/social/cover.png">
  <meta name="twitter:image:alt" content="さまざまな姿のClawd">
  <!-- sharing:end -->`,
  );
  if (page.path === "index.html") {
    const cards = gamePages
      .map(
        ({ game, urlPath }) =>
          `      <a class="game-card ${game.color}" href="${options.published ? `${basePath(options.siteURL)}${urlPath.slice(1)}` : urlPath.replace(/\/$/, "")}"><div class="card-art ${game.id}"><img src="./assets/clawd/${game.image}.png" alt="" width="180" height="180"></div><div class="card-info"><h2>${game.title}</h2><span class="card-play" aria-hidden="true">${icon("play", "./assets/icons/play.svg")}</span></div></a>`,
      )
      .join("\n");
    html = html.replace(
      /<nav id="game-grid"[\s\S]*?<\/nav>/,
      `<nav id="game-grid" class="game-grid" aria-label="ゲーム一覧">\n${cards}\n    </nav>`,
    );
  }
  return publicMetadata(html, page.urlPath, options.siteURL);
}

export function publicMetadata(
  html: string,
  path: string,
  siteURL?: string,
): string {
  html = html
    .replace(/\s*<link\b[^>]*rel="canonical"[^>]*>/g, "")
    .replace(/\s*<meta\b[^>]*property="og:url"[^>]*>/g, "");
  const image = escapeHTML(`${siteURL ?? ""}/assets/social/cover.png`);
  html = html.replace(
    /(<meta\b[^>]*(?:property="og:image"|name="twitter:image")\s+content=")[^"]*(")/g,
    (_, before, after) => `${before}${image}${after}`,
  );
  if (!siteURL) return html;
  const url = escapeHTML(`${siteURL}${path}`);
  return html.replace(
    "</head>",
    `  <link rel="canonical" href="${url}">\n  <meta property="og:url" content="${url}">\n</head>`,
  );
}
