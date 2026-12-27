import { expect } from "@playwright/test";
import assert from "node:assert/strict";
import type { BrowserScenario } from "./harness";

export const pet: BrowserScenario = async (suite) => {
  const { open } = suite;
  const page = await open("pet");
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
  assert(
    !["pet", "content", "dance"].includes(
      (await pet.getAttribute("data-mood"))!,
    ),
  );
};

export const petStroke: BrowserScenario = async ({ open, expectImage }) => {
  const page = await open("pet");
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
  for (const mood of ["relax", "pet", "pet", "pet", "content"]) {
    await page.clock.runFor(280);
    await page.mouse.move(px + 45, py);
    await page.clock.runFor(280);
    await page.mouse.move(px, py);
    await expect(pet).toHaveAttribute("data-mood", mood);
  }
  await expectImage(page, ".pet-friend img", "clawd-love");
  await page.mouse.up();
  await page.clock.runFor(1500);
  await expect(pet).toHaveAttribute("data-mood", "relax");
  await expectImage(page, ".pet-friend img", "clawd-blink-half");
  await page.clock.runFor(1500);
  await expect(pet).toHaveAttribute("data-mood", "idle");
};

export const petKeyboard: BrowserScenario = async ({ open, activate }) => {
  const page = await open("pet");
  const pet = page.locator(".pet-friend");
  await page.keyboard.press("Tab");
  await page.keyboard.press("ArrowLeft");
  await expect(pet).toHaveAttribute("data-mood", "notice");
  await page.keyboard.down("Space");
  await page.keyboard.up("Space");
  await expect(pet).toBeFocused();
  await activate(page, "#restart");
  await expect(page.locator(".cycle-start")).toBeFocused();
};

export const petStrokeTouch: BrowserScenario = async ({
  gamePage,
  start,
  restart,
}) => {
  const mobile = await gamePage("pet", true);
  await start(mobile, "touch");
  const cdp = await mobile.context().newCDPSession(mobile);
  // These intervals are part of the stroke gesture, not UI readiness delays.
  async function gestureTime(milliseconds: number) {
    const until = await mobile.evaluate(
      (ms) => performance.now() + ms,
      milliseconds,
    );
    await mobile.waitForFunction((until) => performance.now() >= until, until);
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
  await finger("touchEnd", tx);
  await restart(mobile, "touch");
  await start(mobile, "touch");
  await cdp.detach();
};

export const petCancelTouch: BrowserScenario = async ({ gamePage, start }) => {
  const mobile = await gamePage("pet", true);
  await start(mobile, "touch");
  const cdp = await mobile.context().newCDPSession(mobile);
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
  await cdp.send("Input.dispatchTouchEvent", {
    type: "touchCancel",
    touchPoints: [],
  });
  await expect(mobile.locator(".pet-friend")).toHaveAttribute(
    "data-mood",
    "idle",
  );
  await cdp.detach();
};
