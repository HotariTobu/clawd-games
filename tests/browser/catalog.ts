import { games } from "../../src/shared/catalog";
import { expect } from "@playwright/test";
import assert from "node:assert/strict";
import type { BrowserScenario } from "./harness";

export const catalog: BrowserScenario = async (suite) => {
  const { context, base, pageSuffix } = suite;
  const staticContext = await context({
    javaScriptEnabled: false,
    viewport: { width: 390, height: 844 },
  });
  const staticPage = await staticContext.newPage();
  await staticPage.goto(`${base}/`, { waitUntil: "networkidle" });
  await expect(staticPage.locator(".game-card")).toHaveCount(games.length);
  const destinations = await staticPage
    .locator("a.game-card")
    .evaluateAll((links) =>
      links.map((link) => (link as HTMLAnchorElement).href),
    );
  assert.deepEqual(
    destinations.sort(),
    games.map((game) => `${base}/games/${game.id}${pageSuffix}`).sort(),
  );
  await staticPage.locator("a.game-card").nth(1).click();
  assert(staticPage.url().endsWith(`/games/find${pageSuffix}`));
};

export const icons: BrowserScenario = async ({ open, activate, base }) => {
  const page = await open("dance");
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
  await expect(page).toHaveURL(`${base}/`);
  await expect(page.locator(".game-card")).toHaveCount(games.length);
};
