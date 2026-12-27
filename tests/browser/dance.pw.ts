import { test, activate, completed, expectImage, open } from "./harness";
import { expectFits } from "./layout";
import { expect } from "@playwright/test";
import assert from "node:assert/strict";

test(
  "ダンスはお手本・再試行・入力を経て全段階を完了できる",
  { tag: "@layout" },
  async ({ page }) => {
    await open(page, "dance");
    await expect(
      page.locator(".copy-dancer .ui-icon, .pose-arrow"),
    ).toHaveCount(0);
    const directions = new Set<string>();
    for (let n = 1; n <= 6; n++) {
      await test.step(`ダンス ${n} / 6`, async () => {
        const sequence: string[] = [];
        await page.clock.runFor(700);
        for (let i = 0; i < n + 1; i++) {
          const direction = (await page
            .locator(".teacher")
            .getAttribute("data-pose"))!;
          sequence.push(direction);
          directions.add(direction);
          await expectImage(
            page,
            ".teacher img",
            direction === "up" ? "clawd-dance" : `clawd-dance-${direction}`,
          );
          await expect(page.locator(".copy-turn")).toHaveText("お手本");
          await expect(
            page.locator(`[data-direction="${direction}"]`),
          ).toHaveClass(/demonstrated/);
          await expect(page.locator(".copy-dot.current")).toHaveCount(1);
          await page.clock.runFor(850);
        }
        await expect(page.locator(".copy-turn")).toHaveText("まねしてね");
        await expect(page.locator(".light-partner")).toHaveCSS("opacity", "1");
        await expectFits(page, ".copy-dancer, .copy-keys button, #replay");
        if (n === 1) {
          await page.keyboard.press(
            sequence[0] === "right" ? "ArrowLeft" : "ArrowRight",
          );
          await expect(page.locator(".copy-turn")).toHaveText(
            "もう一度見てみよう",
          );
          await expect(
            page.getByRole("button", { name: "左", exact: true }),
          ).toBeDisabled();
          await page.clock.runFor(3400);
          await expect(
            page.getByRole("button", { name: "左", exact: true }),
          ).toBeEnabled();
          await expect(page.locator(".copy-turn")).toHaveText("まねしてね");
          await activate(page, "#replay");
          await expect(page.locator("#board")).toBeFocused();
          await page.clock.runFor(2500);
        }
        for (const direction of sequence) {
          await page.keyboard.press(
            (
              {
                left: "ArrowLeft",
                right: "ArrowRight",
                up: "ArrowUp",
              } as Record<string, string>
            )[direction],
          );
          await expectImage(
            page,
            ".partner img",
            direction === "up" ? "clawd-dance" : `clawd-dance-${direction}`,
          );
        }
        await expect(page.locator(".copy-turn")).toHaveText("ぴったり！");
        await expect(page.locator(".copy-dot.done")).toHaveCount(
          sequence.length,
        );
        await page.clock.runFor(800);
      });
    }
    await expect(page.locator(".cycle-result output")).toHaveText(
      "間違い：1回 · お手本の見直し：1回",
    );
    expect([...directions].sort()).toEqual(["left", "right", "up"]);
    await completed(page, async () => {
      await expect(page.locator("#status")).toHaveText("1 / 6");
      await expect(page.locator(".copy-dot.done")).toHaveCount(0);
      await page.clock.runFor(700);
      const direction = await page
        .locator(".teacher")
        .getAttribute("data-pose");
      await page.clock.runFor(1800);
      await page.locator(`[data-direction="${direction}"]`).click();
      await expect(page.locator(".copy-dot.done")).toHaveCount(1);
    });
  },
);

test("ダンスは入力方式を切り替えても操作とフォーカス表示を保つ", async ({
  page,
}) => {
  await open(page, "dance");
  await page.clock.runFor(700);
  const direction = await page.locator(".teacher").getAttribute("data-pose");
  await page.clock.runFor(1800);
  await page.locator("#restart").focus();
  await expect(page.locator("#restart")).toBeFocused();
  await page.keyboard.press("ArrowRight");
  await expect(page.locator(".copy-turn")).toHaveText("まねしてね");
  await expect(page.locator(".copy-dot.done")).toHaveCount(0);
  await page.locator(`[data-direction="${direction}"]`).click();
  await expect(page.locator(".copy-dot.done")).toHaveCount(1);
  assert.equal(
    await page
      .locator(`[data-direction="${direction}"]`)
      .evaluate((e) => getComputedStyle(e).outlineStyle),
    "none",
  );
});
