import { expectFits } from "./layout";
import { expect } from "@playwright/test";
import assert from "node:assert/strict";
import type { BrowserScenario } from "./harness";

export const hide: BrowserScenario = async (suite) => {
  const { open, activate, completed } = suite;
  const page = await open("hide");
  const friends = new Set<string>();
  for (let i = 0; i < 6; i++) {
    suite.step(`hide: round ${i + 1}/6`);
    await expect(page.locator(".hide-cue")).toHaveText("この箱を覚えてね");
    await expectFits(page, ".hide-cue");
    const revealed = page.locator(".hide-box.revealed .hidden-friend");
    await expect(revealed).toBeVisible();
    friends.add((await revealed.getAttribute("src"))!);
    if (i === 0) {
      const correct = await page
        .locator(".hide-box.revealed")
        .getAttribute("data-box");
      const wrong = await page
        .locator(`.hide-box:not([data-box="${correct}"])`)
        .first()
        .getAttribute("data-box");
      await page.clock.runFor(2000);
      await expect(page.locator(".hide-cue")).toHaveText("よく見てね");
      await page.clock.runFor(13000);
      await expect(page.locator(".hide-cue")).toHaveText("どの箱かな？");
      await activate(page, `[data-box="${wrong}"]`);
      await expect(page.locator(".hide-cue")).toHaveText("こっちだった！");
      await expect(page.locator("#status")).toHaveText("1 / 6 · 間違い：1回");
      await page.clock.runFor(1700);
      await expect(page.locator("#board")).toHaveAttribute(
        "data-phase",
        "peek",
      );
    }
    const target = await page
      .locator(".hide-box.revealed")
      .getAttribute("data-box");
    assert(target !== null, "Observe the revealed box before shuffling");
    await page.clock.runFor(15000);
    await expect(page.locator(".hide-cue")).toHaveText("どの箱かな？");
    await activate(page, `[data-box="${target}"]`);
    await expect(page.locator(".hide-cue")).toHaveText("見つけた！");
    await expect(page.locator("#board")).toBeFocused();
    await page.clock.runFor(1700);
  }
  assert.equal(friends.size, 6, "six different hide-and-seek characters");
  await expect(page.locator(".cycle-result output")).toHaveText("間違い：1回");
  await completed(page, "hide");
};
