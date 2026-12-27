import { projectPath } from "./lib/paths";
import { coverHTML } from "./lib/cover";
import { chromium } from "@playwright/test";
import { games } from "../src/shared/catalog";

export async function generateCover() {
  const images = await Promise.all(
    games.map(async (game) => {
      const png = await Bun.file(
        projectPath(`src/assets/clawd/${game.image}.png`),
      ).arrayBuffer();
      return `data:image/png;base64,${Buffer.from(png).toString("base64")}`;
    }),
  );
  const browser = await chromium.launch({ headless: true });
  try {
    const page = await browser.newPage({
      viewport: { width: 1200, height: 630 },
      deviceScaleFactor: 1,
    });
    await page.setContent(coverHTML(images));
    await page.locator("img").evaluateAll(async (es) => {
      await Promise.all(es.map((e) => (e as HTMLImageElement).decode()));
    });
    await page.screenshot({ path: projectPath("src/assets/social/cover.png") });
  } finally {
    await browser.close();
  }
}

if (import.meta.main) await generateCover();
