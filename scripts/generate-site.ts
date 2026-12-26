import { projectPath } from "./lib/paths";
import { games } from "../src/shared/catalog";
import { icon } from "../src/shared/icons";
import {
  descriptions,
  siteDescription,
  siteTitle,
} from "../src/shared/metadata";

const pages = [
  { path: "index.html", title: siteTitle, description: siteDescription },
  ...games.map((game) => ({
    path: `games/${game.id}/index.html`,
    title: `${game.title} · Clawd Games`,
    description: descriptions[game.id],
  })),
];
export function renderPage(html: string, path: string): string {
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
  <meta property="og:image:alt" content="さまざまな姿のClawdを並べたカバー画像">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${page.title}">
  <meta name="twitter:description" content="${page.description}">
  <meta name="twitter:image" content="/assets/social/cover.png">
  <meta name="twitter:image:alt" content="さまざまな姿のClawdを並べたカバー画像">
  <!-- sharing:end -->`,
  );
  if (page.path === "index.html") {
    const cards = games
      .map(
        (game) =>
          `      <a class="game-card ${game.color}" href="/games/${game.id}"><div class="card-art ${game.id}"><img src="./assets/clawd/${game.image}.png" alt="" width="180" height="180"></div><div class="card-info"><h2>${game.title}</h2><span class="card-play" aria-hidden="true">${icon("play", "./assets/icons/play.svg")}</span></div></a>`,
      )
      .join("\n");
    html = html.replace(
      /<nav id="game-grid"[\s\S]*?<\/nav>/,
      `<nav id="game-grid" class="game-grid" aria-label="ゲーム一覧">\n${cards}\n    </nav>`,
    );
  }
  return html;
}

export async function generateSite() {
  for (const page of pages) {
    const file = projectPath("src", page.path);
    await Bun.write(file, renderPage(await Bun.file(file).text(), page.path));
  }
}

if (import.meta.main) await generateSite();
