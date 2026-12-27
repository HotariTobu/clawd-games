import { expectFits } from "./layout";
import { expect } from "@playwright/test";
import assert from "node:assert/strict";
import type { BrowserScenario } from "./harness";

export const dance: BrowserScenario = async (suite) => {
  const { open, activate, completed, expectImage } = suite;
  const page = await open("dance");
  await expect(page.locator(".copy-dancer .ui-icon, .pose-arrow")).toHaveCount(
    0,
  );
  for (let n = 1; n <= 6; n++) {
    suite.step(`dance: round ${n}/6`);
    const sequence: string[] = [];
    await page.clock.runFor(700);
    for (let i = 0; i < n + 1; i++) {
      const direction = (await page
        .locator(".teacher")
        .getAttribute("data-pose"))!;
      sequence.push(direction);
      await expectImage(
        page,
        ".teacher img",
        direction === "up" ? "clawd-dance" : `clawd-dance-${direction}`,
      );
      await expect(page.locator(".copy-turn")).toHaveText("お手本");
      await expect(page.locator(`[data-direction="${direction}"]`)).toHaveClass(
        /demonstrated/,
      );
      assert.equal(await page.locator(".copy-dot.current").count(), 1);
      await page.clock.runFor(850);
    }
    await expect(page.locator(".copy-turn")).toHaveText("まねしてね");
    await expect(page.locator(".light-partner")).toHaveCSS("opacity", "1");
    await expectFits(page, ".copy-dancer, .copy-keys button, #replay");
    if (n === 1) {
      await page.keyboard.press("ArrowRight");
      await expect(page.locator(".copy-turn")).toHaveText("もう一度見てみよう");
      await expect(page.locator("#board")).toHaveAttribute(
        "data-phase",
        "retry",
      );
      await page.clock.runFor(3400);
      await expect(page.locator("#board")).toHaveAttribute(
        "data-phase",
        "input",
      );
      await activate(page, "#replay");
      await expect(page.locator("#board")).toBeFocused();
      await page.clock.runFor(2500);
    }
    for (const direction of sequence) {
      await page.keyboard.press(
        (
          { left: "ArrowLeft", right: "ArrowRight", up: "ArrowUp" } as Record<
            string,
            string
          >
        )[direction],
      );
      await expectImage(
        page,
        ".partner img",
        direction === "up" ? "clawd-dance" : `clawd-dance-${direction}`,
      );
    }
    await expect(page.locator(".copy-turn")).toHaveText("ぴったり！");
    assert.equal(await page.locator(".copy-dot.done").count(), sequence.length);
    await page.clock.runFor(800);
  }
  await expect(page.locator(".cycle-result output")).toHaveText(
    "間違い：1回 · お手本の見直し：1回",
  );
  await completed(page, "dance");
};

export const danceInput: BrowserScenario = async ({ open }) => {
  const page = await open("dance");
  await page.clock.runFor(2500);
  await page.locator("#restart").focus();
  await expect(page.locator("#restart")).toBeFocused();
  await page.keyboard.press("ArrowRight");
  await expect(page.locator("#board")).toHaveAttribute("data-phase", "input");
  await expect(page.locator(".copy-dot.done")).toHaveCount(0);
  await page.locator('[data-direction="left"]').click();
  await expect(page.locator(".copy-dot.done")).toHaveCount(1);
  assert.equal(
    await page
      .locator('[data-direction="left"]')
      .evaluate((e) => getComputedStyle(e).outlineStyle),
    "none",
  );
};
