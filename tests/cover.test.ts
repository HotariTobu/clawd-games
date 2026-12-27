import { expect, test } from "bun:test";
import { projectPath } from "../scripts/lib/paths";

test("カバーはゲーム数が変わっても画像が画面内に収まる", async () => {
  const { chromium } = await import("@playwright/test");
  const { coverHTML } = await import("../scripts/lib/cover");
  const browser = await chromium.launch({ headless: true });
  try {
    const page = await browser.newPage({
      viewport: { width: 1200, height: 630 },
    });
    const png = Buffer.from(
      await Bun.file(projectPath("src/assets/clawd/clawd.png")).arrayBuffer(),
    ).toString("base64");
    for (const count of [0, 1, 2, 8, 9, 16, 32]) {
      await page.setContent(
        coverHTML(Array(count).fill(`data:image/png;base64,${png}`)),
      );
      await page
        .locator("img")
        .evaluateAll((images) =>
          Promise.all(
            images.map((image) => (image as HTMLImageElement).decode()),
          ),
        );
      expect(await page.locator(".tile").count()).toBe(count);
      expect(
        await page.locator(".tile").evaluateAll((tiles) =>
          tiles.every((tile) => {
            const rect = tile.getBoundingClientRect();
            const image = tile.querySelector("img")!;
            return (
              rect.left >= 0 &&
              rect.right <= innerWidth &&
              rect.top >= 0 &&
              rect.bottom <= innerHeight &&
              image.clientWidth > 0 &&
              image.clientHeight > 0 &&
              image.clientWidth <= tile.clientWidth &&
              image.clientHeight <= tile.clientHeight &&
              !(tile as HTMLElement).style.background.includes("undefined")
            );
          }),
        ),
      ).toBe(true);
    }
  } finally {
    await browser.close();
  }
}, 30_000);
