import {
  test,
  activate,
  expectImage,
  gamePage,
  open,
  restart,
  start,
} from "./harness";
import { expect } from "@playwright/test";

test("触れ合いはホバーだけではなでた反応を示さない", async ({ page }) => {
  await open(page, "pet");
  const pet = page.locator(".pet-friend");
  const petRect = (await pet.boundingBox())!;
  const px = petRect.x + petRect.width * 0.5,
    py = petRect.y + petRect.height * 0.45;
  await page.mouse.move(px, py);
  for (let i = 0; i < 5; i++) {
    await page.clock.runFor(80);
    await page.mouse.move(px + 45, py);
    await page.clock.runFor(80);
    await page.mouse.move(px, py);
  }
  await expect(pet).not.toHaveAttribute("data-mood", /^(pet|content|dance)$/);
  await expectImage(page, ".pet-friend img", "clawd");
});

test(
  "触れ合いはマウスでなでると反応し、離すと落ち着く",
  { tag: "@layout" },
  async ({ page }) => {
    await open(page, "pet");
    const pet = page.locator(".pet-friend");
    const petRect = (await pet.boundingBox())!;
    const px = petRect.x + petRect.width * 0.5,
      py = petRect.y + petRect.height * 0.45;
    await page.mouse.move(px, py);
    await page.mouse.down();
    await page.clock.runFor(120);
    await page.mouse.move(px + 18, py);
    await page.clock.runFor(160);
    await page.mouse.move(px + 45, py);
    await expect(pet).not.toHaveAttribute("data-mood", "pet");
    await page.clock.runFor(280);
    await page.mouse.move(px, py);
    await expect(pet).toHaveAttribute("data-mood", "notice");
    await expectImage(page, ".pet-friend img", "clawd");
    for (const mood of ["relax", "pet", "pet", "pet", "content"]) {
      await page.clock.runFor(280);
      await page.mouse.move(px + 45, py);
      await page.clock.runFor(280);
      await page.mouse.move(px, py);
      await expect(pet).toHaveAttribute("data-mood", mood);
      await expectImage(
        page,
        ".pet-friend img",
        mood === "relax"
          ? "clawd-blink-half"
          : mood === "content"
            ? "clawd-love"
            : ["clawd-nadenade", "clawd-nadenade-stroke"],
      );
    }
    await expectImage(page, ".pet-friend img", "clawd-love");
    await page.mouse.up();
    await page.clock.runFor(1500);
    await expect(pet).toHaveAttribute("data-mood", "relax");
    await expectImage(page, ".pet-friend img", "clawd-blink-half");
    await page.clock.runFor(1500);
    await expect(pet).toHaveAttribute("data-mood", "idle");
    await expectImage(page, ".pet-friend img", "clawd");
  },
);

test("触れ合いはキー操作で反応し、リセットで開始画面に戻る", async ({
  page,
}) => {
  await open(page, "pet");
  const pet = page.locator(".pet-friend");
  await page.keyboard.press("Tab");
  await page.keyboard.press("ArrowLeft");
  await expect(pet).toHaveAttribute("data-mood", "notice");
  await expectImage(page, ".pet-friend img", "clawd");
  await page.keyboard.down("Space");
  await expectImage(page, ".pet-friend img", "clawd-in-hands");
  await page.keyboard.up("Space");
  await expect(pet).toBeFocused();
  await expectImage(page, ".pet-friend img", "clawd");
  await activate(page, "#restart");
  await expect(page.locator(".cycle-start")).toBeFocused();
});

test(
  "タッチでなでると反応し、リセット後に再開できる",
  { tag: "@touch" },
  async ({ page }) => {
    const mobile = await gamePage(page, "pet", true);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await start(mobile, "touch");
    const cdp = await mobile.context().newCDPSession(mobile);
    try {
      // These intervals are part of the stroke gesture, not UI readiness delays.
      async function gestureTime(milliseconds: number) {
        const until = await mobile.evaluate(
          (ms) => performance.now() + ms,
          milliseconds,
        );
        await mobile.waitForFunction(
          (until) => performance.now() >= until,
          until,
        );
      }
      const petBox = (await mobile.locator(".pet-friend").boundingBox())!;
      const tx = petBox.x + petBox.width / 2,
        ty = petBox.y + petBox.height * 0.45;
      const finger = async (
        type: "touchStart" | "touchMove" | "touchEnd" | "touchCancel",
        x: number,
      ) =>
        cdp.send("Input.dispatchTouchEvent", {
          type,
          touchPoints:
            type === "touchEnd" || type === "touchCancel" ? [] : [{ x, y: ty }],
        });
      await finger("touchStart", tx);
      await gestureTime(120);
      await finger("touchMove", tx + 18);
      await gestureTime(160);
      await finger("touchMove", tx + 42);
      await gestureTime(280);
      await finger("touchMove", tx);
      await expect(mobile.locator(".pet-friend")).toHaveAttribute(
        "data-mood",
        "notice",
      );
      for (const mood of ["relax", "pet"]) {
        await gestureTime(280);
        await finger("touchMove", tx + 42);
        await gestureTime(280);
        await finger("touchMove", tx);
        await expect(mobile.locator(".pet-friend")).toHaveAttribute(
          "data-mood",
          mood,
        );
      }
      await expectImage(page, ".pet-friend img", "clawd-nadenade");
      await finger("touchEnd", tx);
      await restart(mobile, "touch");
      await start(mobile, "touch");
      await expectImage(page, ".pet-friend img", "clawd");
      await mobile.getByRole("button", { name: /^Clawd。/ }).tap();
      await expectImage(page, ".pet-friend img", "clawd");
    } finally {
      await cdp.detach();
    }
  },
);

test(
  "タッチで長押しするとつまみ、キャンセルすると元に戻る",
  { tag: "@touch" },
  async ({ page }) => {
    const mobile = await gamePage(page, "pet", true);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await start(mobile, "touch");
    const cdp = await mobile.context().newCDPSession(mobile);
    try {
      const pinchBox = (await mobile.locator(".pet-friend").boundingBox())!;
      await cdp.send("Input.dispatchTouchEvent", {
        type: "touchStart",
        touchPoints: [
          {
            x: pinchBox.x + pinchBox.width / 2,
            y: pinchBox.y + pinchBox.height * 0.45,
          },
        ],
      });
      await expect(mobile.locator(".pet-friend")).toHaveAttribute(
        "data-mood",
        "pinch",
      );
      await expectImage(page, ".pet-friend img", "clawd-pinch");
      await cdp.send("Input.dispatchTouchEvent", {
        type: "touchCancel",
        touchPoints: [],
      });
      await expect(mobile.locator(".pet-friend")).toHaveAttribute(
        "data-mood",
        "idle",
      );
      await expectImage(page, ".pet-friend img", "clawd");
    } finally {
      await cdp.detach();
    }
  },
);
