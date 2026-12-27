import { expect } from "@playwright/test";
import assert from "node:assert/strict";
import type { BrowserScenario } from "./harness";

export const stack: BrowserScenario = async (suite) => {
  const { open, activate, nextStackShape } = suite;
  const page = await open("stack");
  await page.keyboard.press("Tab");
  for (let i = 0; i < 20; i++) await page.keyboard.press("ArrowLeft");
  await page.clock.runFor(2000);
  await page.keyboard.press("Space");
  await expect(page.locator("#board")).toBeFocused();
  await nextStackShape(page);
  await expect(page.locator("body")).toHaveAttribute("data-cycle", "playing");
  await expect(page.locator(".stack-held")).toBeVisible();
  await expect(page.locator("#status")).toContainText("落ちた：1体");
  await activate(page, ".stack-held");
  await nextStackShape(page);
  await expect(page.locator("body")).toHaveAttribute("data-cycle", "playing");
  await activate(page, "#restart");
  await expect(page.locator("#status")).toHaveText(
    "積んでいる：0体 · 落ちた：0体",
  );
};

export const stackShapes: BrowserScenario = async ({
  step,
  open,
  activate,
  nextStackShape,
}) => {
  const page = await open("stack");
  const seen = new Set<string>();
  for (let i = 0; i < 10; i++) {
    step(`stack: shape ${i + 1}/10`);
    const held = page.locator(".stack-held");
    await expect(held).toBeVisible();
    seen.add((await held.getAttribute("data-image"))!);
    await activate(page, ".stack-held");
    await nextStackShape(page);
    await expect(page.locator("body")).toHaveAttribute("data-cycle", "playing");
  }
  assert.equal(seen.size, 10);
};
