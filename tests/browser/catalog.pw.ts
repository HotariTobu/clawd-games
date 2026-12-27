import { test, activate, open } from "./harness";
import { games } from "../../src/shared/catalog";
import { expect } from "@playwright/test";
import assert from "node:assert/strict";

test.describe("JavaScriptなしの一覧", () => {
  test.use({ javaScriptEnabled: false });

  test(
    "一覧はJavaScriptなしでゲームへ遷移できる",
    { tag: "@layout" },
    async ({ page, baseURL }) => {
      await page.goto(`${baseURL}/`);
      await expect(page.locator(".game-card")).toHaveCount(games.length);
      for (const card of await page.locator(".game-card").all()) {
        await card.scrollIntoViewIfNeeded();
        await expect(card).toBeInViewport({ ratio: 1 });
        expect(
          await card.evaluate((card) =>
            [...card.querySelectorAll("h2, p")].every(
              (element) =>
                element.scrollWidth <= element.clientWidth &&
                element.scrollHeight <= element.clientHeight,
            ),
          ),
          "Card text must not be clipped",
        ).toBe(true);
        for (const image of await card.locator("img").all()) {
          await expect(image).toHaveJSProperty("complete", true);
          expect(
            await image.evaluate(
              (image: HTMLImageElement) => image.naturalWidth,
            ),
          ).toBeGreaterThan(0);
        }
      }
      const boxes = await page
        .locator(".game-card")
        .evaluateAll((cards) =>
          cards.map((card) => card.getBoundingClientRect().toJSON()),
        );
      for (let i = 0; i < boxes.length; i++)
        for (const other of boxes.slice(i + 1)) {
          const box = boxes[i];
          expect(
            box.left < other.right &&
              box.right > other.left &&
              box.top < other.bottom &&
              box.bottom > other.top,
            "Catalog cards must not overlap",
          ).toBe(false);
        }
      const destinations = await page
        .locator("a.game-card")
        .evaluateAll((links) =>
          links.map((link) => (link as HTMLAnchorElement).href),
        );
      assert.deepEqual(
        destinations.sort(),
        games.map((game) => `${baseURL}/games/${game.id}/`).sort(),
      );
      await page.locator(`a.game-card[href$="/games/find/"]`).click();
      await expect(page).toHaveURL(`${baseURL}/games/find/`);
    },
  );
});

test("操作アイコンの画像を読み込める", async ({ page, baseURL }) => {
  await open(page, "dance");
  assert(
    await page.locator(".ui-icon:visible").evaluateAll(async (es) => {
      await Promise.all(es.map((e) => (e as HTMLImageElement).decode()));
      return (
        es.length > 0 &&
        es.every(
          (e) =>
            e.tagName === "IMG" && (e as HTMLImageElement).naturalWidth > 0,
        )
      );
    }),
  );
  await activate(page, ".game-header a");
  await expect(page).toHaveURL(`${baseURL}/`);
  await expect(page.locator(".game-card")).toHaveCount(games.length);
});
