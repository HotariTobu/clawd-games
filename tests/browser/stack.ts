import { shapes } from "../../src/games/stack/shapes";
import { expect } from "@playwright/test";
import { seededRandom } from "../helpers/random";
import { expectFits } from "./layout";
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
  restart,
  start,
}) => {
  const page = await open("stack");
  await page.evaluate(`Math.random = (${seededRandom.toString()})(42)`);
  await restart(page);
  await start(page);
  const seen = new Set<string>();
  for (let i = 0; i < shapes.length; i++) {
    step(`stack: shape ${i + 1}/${shapes.length}`);
    const held = page.locator(".stack-held");
    await expectFits(page, ".stack-held, .stack-next-wrap");
    seen.add((await held.getAttribute("data-image"))!);
    const before = (await held.boundingBox())!;
    const sprite = await held
      .locator("canvas")
      .evaluate((canvas: HTMLCanvasElement) => canvas.toDataURL());
    const preview = await page
      .locator(".stack-next")
      .evaluate((canvas: HTMLCanvasElement) => canvas.toDataURL());
    await activate(page, ".stack-held");
    const dropped = page.locator(".stack-piece").last();
    expect(
      await dropped.evaluate((canvas: HTMLCanvasElement) => canvas.toDataURL()),
    ).toBe(sprite);
    const after = (await dropped.boundingBox())!;
    expect(after.width).toBeCloseTo(before.width, 1);
    expect(after.height).toBeCloseTo(before.height, 1);
    await nextStackShape(page);
    expect(
      await held
        .locator("canvas")
        .evaluate((canvas: HTMLCanvasElement) => canvas.toDataURL()),
    ).toBe(preview);
    await expect(page.locator("body")).toHaveAttribute("data-cycle", "playing");
  }
  expect([...seen].sort()).toEqual(shapes.map((shape) => shape.image).sort());
};

export const stackDrag: BrowserScenario = async ({ open, nextStackShape }) => {
  const page = await open("stack");
  const held = page.locator(".stack-held");
  const before = (await held.boundingBox())!;
  const field = (await page.locator("#board").boundingBox())!;
  await page.mouse.move(
    before.x + before.width / 2,
    before.y + before.height / 2,
  );
  await page.mouse.down();
  await expect(held).toHaveClass(/held/);
  await page.mouse.move(
    field.x + field.width * 0.15,
    before.y + before.height / 2,
    { steps: 5 },
  );
  await page.clock.runFor(500);
  const moved = (await held.boundingBox())!;
  expect(moved.x).toBeLessThan(before.x - field.width * 0.1);
  await page.mouse.up();
  await expect(held).toBeHidden();
  await nextStackShape(page);
  await expect(page.locator("#status")).toContainText("落ちた：1体");
  await expect(held).toBeVisible();
};
