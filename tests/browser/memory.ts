import { expect } from "@playwright/test";
import assert from "node:assert/strict";
import type { BrowserScenario } from "./harness";

export const memory: BrowserScenario = async (suite) => {
  const { open, activate, completed } = suite;
  const page = await open("memory");
  await page.evaluate(() => {
    window.originalCards = [...document.querySelectorAll(".memory-card")];
  });
  const decks: string[][] = [];
  for (const [round, count] of [3, 4, 6].entries()) {
    await expect(page.locator("#board")).toHaveAttribute(
      "data-round",
      String(round + 1),
    );
    const deck = await page
      .locator(".memory-card:not([hidden]) img")
      .evaluateAll((es) => es.map((e) => e.getAttribute("src")!));
    assert.equal(new Set(deck).size, count);
    decks.push(deck);
    for (const name of new Set(deck))
      assert.equal(deck.filter((n) => n === name).length, 2);
    const known = new Map<number, string>();
    while (
      (await page.locator("body").getAttribute("data-cycle")) === "playing" &&
      (await page.locator("#board").getAttribute("data-round")) ===
        String(round + 1)
    ) {
      const indices = await page
        .locator(".memory-card.face-down:not([hidden])")
        .evaluateAll((es) =>
          es.map((e) => Number((e as HTMLElement).dataset.index)),
        );
      const pair = [...new Set(known.values())]
        .map((name) => indices.filter((i) => known.get(i) === name))
        .find((match) => match.length === 2);
      let pick = pair ?? indices.filter((i) => !known.has(i)).slice(0, 2);
      if (pick.length < 2) pick = indices.slice(0, 2);
      for (const i of pick) {
        await activate(page, `[data-index="${i}"]`);
        known.set(
          i,
          (await page.locator(`[data-index="${i}"] img`).getAttribute("src"))!,
        );
      }
      await page.clock.runFor(1000);
      assert(
        await page.evaluate(() =>
          window.originalCards.every(
            (e: Element, i: number) =>
              e === document.querySelectorAll(".memory-card")[i],
          ),
        ),
      );
    }
  }
  assert.notDeepEqual(decks[0], decks[1]);
  await completed(page, "memory");
  await expect(page.locator("#board")).toHaveAttribute("data-round", "1");
};

export const memoryReset: BrowserScenario = async ({
  open,
  activate,
  start,
}) => {
  const page = await open("memory");
  const names = await page
    .locator(".memory-card img")
    .evaluateAll((es) => es.map((e) => e.getAttribute("src")));
  const second = names.findIndex((name) => name !== names[0]);
  await activate(page, '[data-index="0"]');
  await activate(page, `[data-index="${second}"]`);
  await activate(page, "#restart");
  await start(page);
  await activate(page, '[data-index="0"]');
  await page.clock.runFor(1000);
  await expect(page.locator('[data-index="0"] img')).toBeVisible();
  await expect(page.locator("#status")).toHaveText("1 / 3 · 0 / 3組 · 0回");
};
