import { test, activate, completed, open, restart, start } from "./harness";
import { expect } from "@playwright/test";
import { readFile } from "node:fs/promises";
import assert from "node:assert/strict";
import { projectPath } from "../../scripts/lib/paths";
import { characters } from "../../src/shared/characters";

test(
  "広場は静止姿勢と反転を保ち、全段階を完了して再開できる",
  { tag: "@layout" },
  async ({ page }) => {
    await open(page, "find");
    await page.emulateMedia({ reducedMotion: "reduce" });
    await restart(page);
    await start(page);
    const initialFacing = await page
      .locator(".find-resident .find-facing")
      .evaluateAll((es) => es.map((e) => getComputedStyle(e).transform));
    assert(initialFacing.includes("matrix(-1, 0, 0, 1, 0, 0)"));
    const heldPositions = await page
      .locator(".find-resident")
      .evaluateAll((es) =>
        es.map((e) => ({
          name: e.querySelector("img")!.getAttribute("src")!,
          left: (e as HTMLElement).style.left,
          top: (e as HTMLElement).style.top,
        })),
      );
    const artwork = await Promise.all(
      characters.map(async (character) => ({
        character,
        bytes: Buffer.from(
          await readFile(
            projectPath(`src/assets/clawd/${character.image}.png`),
          ),
        ),
      })),
    );
    const cast = await Promise.all(
      heldPositions.map(async (item) => {
        const response = await page.request.get(
          new URL(item.name, page.url()).href,
        );
        const bytes = await response.body();
        const match = artwork.find((asset) => asset.bytes.equals(bytes));
        assert(match, `Unknown resident artwork: ${item.name}`);
        return match.character;
      }),
    );
    await expect(page.locator(".find-resident:visible")).toHaveCount(12);
    assert(
      cast.some((character) => !character.walk),
      "Resting-character check must exercise at least one resident",
    );
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.clock.runFor(5000);
    for (const [i, item] of heldPositions.entries()) {
      if (!cast[i].walk) {
        assert.deepEqual(
          await page
            .locator(`[data-index="${i}"]`)
            .evaluate((e) => [
              (e as HTMLElement).style.left,
              (e as HTMLElement).style.top,
            ]),
          [item.left, item.top],
        );
      }
    }
    assert.deepEqual(
      await page
        .locator(".find-resident .find-facing")
        .evaluateAll((es) => es.map((e) => getComputedStyle(e).transform)),
      initialFacing,
    );
    assert(
      await page
        .locator(".find-resident")
        .evaluateAll(
          (elements, before) =>
            elements.some(
              (element, i) =>
                (element as HTMLElement).style.left !== before[i].left ||
                (element as HTMLElement).style.top !== before[i].top,
            ),
          heldPositions,
        ),
      "Walking residents must actually move",
    );
    // With reduced motion the displayed resident and clue use their base artwork.
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.clock.runFor(20);
    const targets = new Set<string>();
    for (let i = 0; i < 10; i++) {
      await test.step(`広場 ${i + 1} / 10`, async () => {
        const clue = (await page
          .locator(".find-clue img")
          .getAttribute("src"))!;
        targets.add(clue);
        const residents = await page
          .locator(".find-resident img")
          .evaluateAll((elements) =>
            elements.map((element) => element.getAttribute("src")),
          );
        const target = residents.indexOf(clue);
        assert(target >= 0, "Displayed clue must have a matching resident");
        assert.equal(residents.filter((source) => source === clue).length, 1);
        assert.equal(
          await page
            .locator(".find-clue .find-facing")
            .evaluate((element) => getComputedStyle(element).transform),
          await page
            .locator(`.find-resident[data-index="${target}"] .find-facing`)
            .evaluate((element) => getComputedStyle(element).transform),
        );
        if (i === 0) {
          const wrong = residents.findIndex((source) => source !== clue);
          await activate(page, `.find-resident[data-index="${wrong}"]`);
          await expect(page.locator("#status")).toHaveText(
            "1 / 10 · 間違い：1回",
          );
          await activate(page, `.find-resident[data-index="${wrong}"]`);
          await expect(page.locator("#status")).toHaveText(
            "1 / 10 · 間違い：1回",
          );
        }
        await activate(page, `.find-resident[data-index="${target}"]`);
        await page.clock.runFor(950);
      });
    }
    assert.equal(targets.size, 10);
    await expect(page.locator(".cycle-result output")).toHaveText(
      "間違い：1回",
    );
    await completed(page, async () => {
      const clue = await page.locator(".find-clue img").getAttribute("src");
      const target = await page
        .locator(".find-resident img")
        .evaluateAll(
          (images, clue) =>
            images.findIndex((image) => image.getAttribute("src") === clue),
          clue,
        );
      expect(target).toBeGreaterThanOrEqual(0);
      await activate(page, `[data-index="${target}"]`);
      await page.clock.runFor(950);
      await expect(page.locator("#status")).toHaveText("2 / 10 · 間違い：0回");
    });
  },
);

test("広場はリセット後に前回の正解を引き継がない", async ({ page }) => {
  await open(page, "find");
  const clue = await page.locator(".find-clue img").getAttribute("src");
  const residents = await page
    .locator(".find-resident img")
    .evaluateAll((elements) =>
      elements.map((element) => element.getAttribute("src")),
    );
  const target = residents.indexOf(clue);
  assert(target >= 0);
  await activate(page, `[data-index="${target}"]`);
  await activate(page, "#restart");
  await start(page);
  await page.clock.runFor(1000);
  await expect(page.locator("#status")).toHaveText("1 / 10 · 間違い：0回");
  await expect(page.locator(".find-resident:disabled")).toHaveCount(0);
  await expect(
    page.locator(".find-mark").filter({ visible: true }),
  ).toHaveCount(0);
});
