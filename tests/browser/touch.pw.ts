import { expect } from "@playwright/test";
import { test, gamePage, start, restart, nextStackShape } from "./harness";

test(
  "タップで広場の正解を選び、リセットできる",
  { tag: "@touch" },
  async ({ page }) => {
    await gamePage(page, "find");
    await page.emulateMedia({ reducedMotion: "reduce" });
    await start(page, "touch");
    const clue = await page.locator(".find-clue img").getAttribute("src");
    const target = await page
      .locator(".find-resident img")
      .evaluateAll(
        (images, clue) =>
          images.findIndex((image) => image.getAttribute("src") === clue),
        clue,
      );
    expect(target).toBeGreaterThanOrEqual(0);
    await page.locator(`[data-index="${target}"]`).tap();
    await page.clock.runFor(950);
    await expect(page.locator("#status")).toHaveText("2 / 10 · 間違い：0回");
    await restart(page, "touch");
  },
);

test(
  "タップでかくれんぼの正解を選べる",
  { tag: "@touch" },
  async ({ page }) => {
    await gamePage(page, "hide");
    await start(page, "touch");
    const target = await page
      .locator(".hide-box.revealed")
      .getAttribute("data-box");
    await page.clock.runFor(15000);
    await page.locator(`[data-box="${target}"]`).tap();
    await expect(page.locator(".hide-cue")).toHaveText("見つけた！");
    await restart(page, "touch");
  },
);

test("タップでカードをめくれる", { tag: "@touch" }, async ({ page }) => {
  await gamePage(page, "memory");
  await start(page, "touch");
  await page.locator('[data-index="0"]').tap();
  await expect(page.locator('[data-index="0"] img')).toBeVisible();
  await restart(page, "touch");
});

test(
  "タップで異なる方向のダンスを入力できる",
  { tag: "@touch" },
  async ({ page }) => {
    await gamePage(page, "dance");
    await start(page, "touch");
    await page.clock.runFor(700);
    const first = await page.locator(".teacher").getAttribute("data-pose");
    await page.clock.runFor(850);
    const second = await page.locator(".teacher").getAttribute("data-pose");
    await page.clock.runFor(950);
    await page.locator(`[data-direction="${first}"]`).tap();
    await page.locator(`[data-direction="${second}"]`).tap();
    await expect(page.locator(".copy-turn")).toHaveText("ぴったり！");
    await restart(page, "touch");
  },
);

test(
  "積み上げはタッチドラッグをキャンセルして再び落とせる",
  { tag: "@touch" },
  async ({ page }) => {
    await gamePage(page, "stack");
    await start(page, "touch");
    const held = page.locator(".stack-held");
    const box = (await held.boundingBox())!;
    const x = box.x + box.width / 2,
      y = box.y + box.height / 2;
    const cdp = await page.context().newCDPSession(page);
    try {
      await cdp.send("Input.dispatchTouchEvent", {
        type: "touchStart",
        touchPoints: [{ x, y }],
      });
      await cdp.send("Input.dispatchTouchEvent", {
        type: "touchMove",
        touchPoints: [{ x: x - 40, y }],
      });
      await page.clock.runFor(500);
      expect((await held.boundingBox())!.x).toBeLessThan(box.x - 5);
      await cdp.send("Input.dispatchTouchEvent", {
        type: "touchCancel",
        touchPoints: [],
      });
      await expect(held).not.toHaveClass(/(?:^|\s)held(?:\s|$)/);
      await expect(page.locator(".stack-piece")).toHaveCount(0);
      const current = (await held.boundingBox())!;
      await cdp.send("Input.dispatchTouchEvent", {
        type: "touchStart",
        touchPoints: [
          {
            x: current.x + current.width / 2,
            y: current.y + current.height / 2,
          },
        ],
      });
      await cdp.send("Input.dispatchTouchEvent", {
        type: "touchEnd",
        touchPoints: [],
      });
      await expect(held).toBeHidden();
      await nextStackShape(page);
      await expect(held).toBeVisible();
      await restart(page, "touch");
    } finally {
      await cdp.detach();
    }
  },
);

test(
  "お引っ越しはタッチドラッグをキャンセルしてから部屋へ配置できる",
  { tag: "@touch" },
  async ({ page }) => {
    await gamePage(page, "move");
    await start(page, "touch");
    const piece = page.locator('[data-piece="0"]');
    const before = (await piece.boundingBox())!;
    const cell = (await page.locator('[data-cell="0"]').boundingBox())!;
    const offset = { x: before.width * 0.3, y: before.height * 0.3 };
    const cdp = await page.context().newCDPSession(page);
    try {
      for (const end of ["touchCancel", "touchEnd"] as const) {
        await cdp.send("Input.dispatchTouchEvent", {
          type: "touchStart",
          touchPoints: [{ x: before.x + offset.x, y: before.y + offset.y }],
        });
        await cdp.send("Input.dispatchTouchEvent", {
          type: "touchMove",
          touchPoints: [{ x: cell.x + offset.x, y: cell.y + offset.y }],
        });
        await expect(page.locator(".move-preview")).toHaveAttribute(
          "data-valid",
          "true",
        );
        await cdp.send("Input.dispatchTouchEvent", {
          type: end,
          touchPoints: [],
        });
        await expect(piece).toHaveAttribute(
          "data-placed",
          String(end === "touchEnd"),
        );
        if (end === "touchCancel")
          expect(await piece.boundingBox()).toEqual(before);
      }
      const placed = (await piece.boundingBox())!;
      expect(placed.x).toBeCloseTo(cell.x, 0);
      expect(placed.y).toBeCloseTo(cell.y, 0);
      await restart(page, "touch");
    } finally {
      await cdp.detach();
    }
  },
);
