import { expect } from "@playwright/test";
import assert from "node:assert/strict";
import type { BrowserScenario } from "./harness";

export const catalog: BrowserScenario = async (suite) => {
  const { browser, base, open } = suite;
  const staticContext = await browser.newContext({
    javaScriptEnabled: false,
    viewport: { width: 390, height: 844 },
  });
  const staticPage = await staticContext.newPage();
  await staticPage.goto(`${base}/`, { waitUntil: "networkidle" });
  await expect(staticPage.locator(".game-card")).toHaveCount(8);
  await expect(staticPage.locator(".card-play .ui-icon").first()).toHaveCSS(
    "filter",
    "brightness(0) invert(1)",
  );
  await staticPage.locator(".game-card").nth(1).click();
  assert(
    staticPage.url().endsWith(`/games/find${process.env.PAGE_SUFFIX ?? ""}`),
  );
  await staticContext.close();
  const page = await open("dance");
  assert(
    await page.locator(".ui-icon:visible").evaluateAll(async (es) => {
      await Promise.all(es.map((e) => (e as HTMLImageElement).decode()));
      return es.every(
        (e) =>
          e.tagName === "IMG" &&
          (e as HTMLImageElement).naturalWidth > 0 &&
          getComputedStyle(e).imageRendering === "auto",
      );
    }),
  );
};
