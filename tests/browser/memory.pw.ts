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
        await expect(page.locator("#status")).toHaveText(
          `${round + 1} / 3 · 0 / ${count}組 · 手数：${totalTurns}回`,
        );
        await expectFits(page, ".memory-card:not([hidden])");
        await expect(page.locator(".memory-card:not([hidden])")).toHaveCount(
          count * 2,
        );
        const known = new Map<number, string>();
        let turns = 0;
        const matchedIndices = new Set<number>();
        while (matchedIndices.size < count * 2) {
          assert(
            ++turns <= count * 3,
            `memory round ${round + 1}: no progress after ${turns} turns`,
          );
          const indices = Array.from({ length: count * 2 }, (_, i) => i).filter(
            (i) => !matchedIndices.has(i),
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
            for (const i of pick) {
              matchedIndices.add(i);
              await expect(
                page.getByRole("button", {
                  name: `${i + 1}番：おそろい`,
                  exact: true,
                }),
              ).toBeDisabled();
            }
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
      await expect(page.locator("#status")).toHaveText(
        "1 / 3 · 0 / 3組 · 手数：0回",
      );
      await expect(
        page.getByRole("button", { name: /番：裏向きのカード$/ }),
      ).toHaveCount(6);
      await expect(
        page.locator(".memory-card img").filter({ visible: true }),
      ).toHaveCount(0);
      await activate(page, '[data-index="0"]');
      await expect(page.locator('[data-index="0"] img')).toBeVisible();
      await page.clock.runFor(1000);
      await expect(page.locator('[data-index="0"] img')).toBeVisible();
    });
    await start(page);
    await expect(page.locator("#status")).toHaveText(
      "1 / 3 · 0 / 3組 · 手数：0回",
    );
  },
);

test("神経衰弱はリセット後に前回のカード処理を引き継がない", async ({
  page,
}) => {
  await open(page, "memory");
  let mismatch = false;
  for (let i = 0; i < 6 && !mismatch; i += 2) {
    const sources: (string | null)[] = [];
    for (const index of [i, i + 1]) {
      await activate(page, `[data-index="${index}"]`);
      await expect(page.locator(`[data-index="${index}"] img`)).toBeVisible();
      sources.push(
        await page.locator(`[data-index="${index}"] img`).getAttribute("src"),
      );
    }
    mismatch = sources[0] !== sources[1];
  }
  expect(mismatch, "Seed must exercise an outstanding mismatch timer").toBe(
    true,
  );
  await activate(page, "#restart");
  await start(page);
  await activate(page, '[data-index="0"]');
  await page.clock.runFor(1000);
  await expect(page.locator('[data-index="0"] img')).toBeVisible();
  await expect(page.locator("#status")).toHaveText(
    "1 / 3 · 0 / 3組 · 手数：0回",
  );
});
