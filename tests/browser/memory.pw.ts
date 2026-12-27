import { test, activate, completed, open, start } from "./harness";
import { expectFits } from "./layout";
import { expect } from "@playwright/test";
import assert from "node:assert/strict";

test(
  "神経衰弱はカードをめくって全段階を完了し、再開できる",
  { tag: "@layout" },
  async ({ page }) => {
    await open(page, "memory");
    let totalTurns = 0;
    for (const [round, count] of [3, 4, 6].entries()) {
      await test.step(`神経衰弱 ${round + 1} / 3`, async () => {
        await expect(page.locator("#board")).toHaveAttribute(
          "data-round",
          String(round + 1),
        );
        await expectFits(page, ".memory-card:not([hidden])");
        await expect(page.locator(".memory-card:not([hidden])")).toHaveCount(
          count * 2,
        );
        const known = new Map<number, string>();
        let turns = 0;
        while (
          (await page.locator("body").getAttribute("data-cycle")) ===
            "playing" &&
          (await page.locator("#board").getAttribute("data-round")) ===
            String(round + 1)
        ) {
          assert(
            ++turns <= count * 3,
            `memory round ${round + 1}: no progress after ${turns} turns`,
          );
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
          assert.equal(
            pick.length,
            2,
            "A turn must reveal two available cards",
          );
          for (const i of pick) {
            await activate(page, `[data-index="${i}"]`);
            await expect(page.locator(`[data-index="${i}"] img`)).toBeVisible();
            await page
              .locator(`[data-index="${i}"] img`)
              .evaluate((image: HTMLImageElement) => image.decode());
            known.set(
              i,
              (await page
                .locator(`[data-index="${i}"] img`)
                .getAttribute("src"))!,
            );
          }
          const matched = known.get(pick[0]) === known.get(pick[1]);
          if (matched) {
            for (const i of pick)
              await expect(page.locator(`[data-index="${i}"]`)).toBeDisabled();
          }
          totalTurns++;
          await page.clock.runFor(1000);
          if (!matched) {
            for (const i of pick) {
              await expect(
                page.locator(`[data-index="${i}"] img`),
              ).toBeHidden();
              await expect(page.locator(`[data-index="${i}"]`)).toBeEnabled();
            }
          }
        }
      });
    }
    await expect(page.locator(".cycle-result output")).toHaveText(
      `手数：${totalTurns}回`,
    );
    await completed(page, async () => {
      await activate(page, '[data-index="0"]');
      await expect(page.locator('[data-index="0"] img')).toBeVisible();
    });
    await expect(page.locator("#board")).toHaveAttribute("data-round", "1");
  },
);

test("神経衰弱はリセット後に前回のカード処理を引き継がない", async ({
  page,
}) => {
  await open(page, "memory");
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
  await expect(page.locator("#status")).toHaveText(
    "1 / 3 · 0 / 3組 · 手数：0回",
  );
});
