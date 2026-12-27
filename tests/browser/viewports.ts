import { expectFits } from "./layout";
import { expect, type Page } from "@playwright/test";
import assert from "node:assert/strict";
import type { BrowserScenario } from "./harness";

export const viewports = [
  [1440, 900],
  [390, 844],
  [320, 568],
  [844, 390],
  [667, 375],
].map(
  ([width, height]) =>
    [
      `${width}×${height}では開始・リセット・結果が画面内に収まり、ダンスの表示位置と積み上げの操作を保つ`,
      async (suite) => {
        const { open, activate, start, nextStackShape, setViewport } = suite;
        let page!: Page;
        setViewport({ width, height });
        for (const slug of [
          "pet",
          "find",
          "hide",
          "memory",
          "stack",
          "launch",
          "move",
          "dance",
        ] as const) {
          page = await suite.gamePage(slug);
          await expectFits(
            page,
            ".game-header, .game-header a, .game-header button, .cycle-start",
          );
          await start(page);
          if (slug === "find")
            await expect(page.locator(".find-resident:visible")).toHaveCount(
              12,
            );
          await expectFits(
            page,
            "#status, #board, #controls button, .rotation-zone, #board button, .copy-dancer, .find-clue, .launch-cushion, .stack-next-wrap",
          );
          assert(
            await page.evaluate(
              () =>
                document.documentElement.scrollWidth === innerWidth &&
                document.documentElement.scrollHeight === innerHeight,
            ),
            `${slug}: ${width}x${height}`,
          );
          await activate(page, "#restart");
          await page.clock.runFor(1500);
          await expect(page.locator("body")).toHaveAttribute(
            "data-cycle",
            "ready",
          );
          await expect(page.locator("#board")).toHaveAttribute("inert", "");
        }
        page = await open("memory");
        for (let round = 1; round <= 3; round++) {
          const deck = await page
            .locator(".memory-card:not([hidden]) img")
            .evaluateAll((es) => es.map((e) => e.getAttribute("src")));
          assert(
            await page.locator(".memory-grid").evaluate((e) => {
              const r = e.getBoundingClientRect(),
                board = e.closest("#board")!.getBoundingClientRect();
              return (
                r.left >= board.left - 1 &&
                r.right <= board.right + 1 &&
                r.top >= board.top - 1 &&
                r.bottom <= board.bottom + 1
              );
            }),
            `memory round ${round} overflows ${width}x${height}`,
          );
          for (const name of new Set(deck)) {
            for (const i of deck.flatMap((value, i) =>
              value === name ? [i] : [],
            ))
              await activate(page, `[data-index="${i}"]`);
          }
          await page.clock.runFor(1000);
        }
        await expect(page.locator("body")).toHaveAttribute(
          "data-cycle",
          "result",
        );
        const fits = await page.locator(".cycle-result").evaluate((e) => {
          const r = e.getBoundingClientRect(),
            shell = e.closest(".play-shell")!.getBoundingClientRect();
          return (
            r.left >= shell.left &&
            r.right <= shell.right &&
            r.top >= shell.top &&
            r.bottom <= shell.bottom &&
            e.scrollWidth === e.clientWidth
          );
        });
        assert(fits, `result overflows ${width}x${height}`);
        await expectFits(
          page,
          ".cycle-result, .cycle-result h2, .cycle-result output, .cycle-actions a, .cycle-actions button",
        );
        page = await open("dance");
        const danceGeometry = () =>
          page
            .locator("#board, .copy-stage, .copy-dancer, .copy-keys")
            .evaluateAll((es) =>
              es.map((e) => {
                const r = e.getBoundingClientRect();
                return [r.x, r.y, r.width, r.height];
              }),
            );
        const watching = await danceGeometry();
        await page.clock.runFor(2500);
        await expect(page.locator("#replay")).toBeVisible();
        assert.deepEqual(
          await danceGeometry(),
          watching,
          `dance input shifts layout ${width}x${height}`,
        );
        await activate(page, "#replay");
        await expect(page.locator("#replay")).toBeHidden();
        assert.deepEqual(
          await danceGeometry(),
          watching,
          `dance replay shifts layout ${width}x${height}`,
        );
        await page.clock.runFor(2500);
        await page.keyboard.press("ArrowLeft");
        await page.keyboard.press("ArrowLeft");
        assert.deepEqual(
          await danceGeometry(),
          watching,
          `dance feedback shifts layout ${width}x${height}`,
        );
        page = await open("stack");
        await page.keyboard.press("Tab");
        for (let i = 0; i < 20; i++) await page.keyboard.press("ArrowLeft");
        await page.clock.runFor(2000);
        await page.keyboard.press("Space");
        await nextStackShape(page);
        await expect(page.locator("body")).toHaveAttribute(
          "data-cycle",
          "playing",
        );
        await expect(page.locator("#status")).toContainText("落ちた：1体");
        await expect(page.locator(".stack-held")).toBeVisible();
      },
    ] satisfies readonly [string, BrowserScenario],
);
