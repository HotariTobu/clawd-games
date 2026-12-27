import { expect } from "@playwright/test";
import assert from "node:assert/strict";
import { projectPath } from "../../scripts/lib/paths";
import { characters } from "../../src/shared/characters";
import type { BrowserScenario } from "./harness";

export const find: BrowserScenario = async (suite) => {
  const { open, activate, completed } = suite;
  const page = await open("find");
  const initialFacing = await page
    .locator(".find-resident .find-facing")
    .evaluateAll((es) => es.map((e) => e.getAttribute("data-mirrored")));
  assert(initialFacing.includes("true"));
  assert.equal(
    await page.locator(".find-clue .find-facing").getAttribute("data-mirrored"),
    initialFacing[0],
  );
  const heldPositions = await page.locator(".find-resident").evaluateAll((es) =>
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
        await Bun.file(
          projectPath(`src/assets/clawd/${character.image}.png`),
        ).arrayBuffer(),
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
  assert(
    cast.some((character) => !character.walk),
    "Resting-character check must exercise at least one resident",
  );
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
      .evaluateAll((es) => es.map((e) => e.getAttribute("data-mirrored"))),
    initialFacing,
  );
  const targets = new Set<string>();
  for (let i = 0; i < 10; i++) {
    suite.step(`find: round ${i + 1}/10`);
    targets.add((await page.locator(".find-clue img").getAttribute("src"))!);
    assert.equal(
      await page
        .locator(".find-clue .find-facing")
        .getAttribute("data-mirrored"),
      await page
        .locator('[data-index="0"] .find-facing')
        .getAttribute("data-mirrored"),
    );
    await activate(page, '[data-index="0"]');
    await page.clock.runFor(950);
  }
  assert.equal(targets.size, 10);
  await completed(page, "find");
};

export const findReset: BrowserScenario = async ({ open, activate, start }) => {
  const page = await open("find");
  await activate(page, '[data-index="0"]');
  await activate(page, "#restart");
  await start(page);
  await page.clock.runFor(1000);
  await expect(page.locator("#status")).toHaveText("1 / 10 · × 0");
  assert.equal(await page.locator(".found").count(), 0);
};
