import { expect, test } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { games } from "../src/shared/catalog";
import { projectPath } from "../scripts/lib/paths";

test("カバーは現在のゲーム数と1件追加した構成で画像が画面内に収まる", async ({
  page,
}) => {
  const { coverHTML } = await import("../scripts/lib/cover");
  await page.setViewportSize({ width: 1200, height: 630 });
  const images = await Promise.all(
    games.map(
      async (game) =>
        `data:image/png;base64,${(await readFile(projectPath(`src/assets/clawd/${game.image}.png`))).toString("base64")}`,
    ),
  );
  for (const count of [images.length, images.length + 1]) {
    await page.setContent(
      coverHTML(
        Array.from({ length: count }, (_, i) => images[i % images.length]),
      ),
    );
    await page
      .locator("img")
      .evaluateAll((images) =>
        Promise.all(
          images.map((image) => (image as HTMLImageElement).decode()),
        ),
      );
    expect(await page.locator(".tile").count()).toBe(count);
    const tiles = await page.locator(".tile").evaluateAll((elements) =>
      elements.map((tile) => {
        const rect = tile.getBoundingClientRect();
        const image = tile.querySelector("img")!.getBoundingClientRect();
        return { tile: rect.toJSON(), image: image.toJSON() };
      }),
    );
    for (const [index, { tile, image }] of tiles.entries()) {
      const label = `${count} tiles: tile ${index}`;
      expect(tile.left, label).toBeGreaterThanOrEqual(0);
      expect(tile.top, label).toBeGreaterThanOrEqual(0);
      expect(tile.right, label).toBeLessThanOrEqual(1200);
      expect(tile.bottom, label).toBeLessThanOrEqual(630);
      expect(image.width, label).toBeGreaterThan(0);
      expect(image.height, label).toBeGreaterThan(0);
      expect(image.left, label).toBeGreaterThanOrEqual(tile.left);
      expect(image.top, label).toBeGreaterThanOrEqual(tile.top);
      expect(image.right, label).toBeLessThanOrEqual(tile.right);
      expect(image.bottom, label).toBeLessThanOrEqual(tile.bottom);
    }
  }
});
