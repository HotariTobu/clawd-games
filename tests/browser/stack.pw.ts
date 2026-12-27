import {
  test,
  activate,
  nextStackShape,
  open,
  restart,
  start,
} from "./harness";
import { shapes } from "../../src/games/stack/shapes";
import { readFile } from "node:fs/promises";
import { projectPath } from "../../scripts/lib/paths";
import { expect } from "@playwright/test";
import { seededRandom } from "../helpers/random";
import { expectFits } from "./layout";

test(
  "積み上げは落下後も継続でき、リセットすると数を初期化する",
  { tag: "@layout" },
  async ({ page }) => {
    await open(page, "stack");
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
    await start(page);
    await expect(page.locator("#status")).toHaveText(
      "積んでいる：0体 · 落ちた：0体",
    );
    await expect(page.locator(".stack-piece")).toHaveCount(0);
    await activate(page, ".stack-held");
    await expect(page.locator(".stack-held")).toBeHidden();
    await nextStackShape(page);
    await expect(page.locator("#status")).toContainText("積んでいる：1体");
  },
);

test(
  "積み上げは全種類の形を継続して落とせる",
  { tag: "@layout" },
  async ({ page }) => {
    await open(page, "stack");
    await page.evaluate(`Math.random = (${seededRandom.toString()})(42)`);
    await restart(page);
    await start(page);
    const seen = new Set<string>();
    const reflections = new Set<boolean>();
    const sourceImages = Object.fromEntries(
      await Promise.all(
        shapes.map(async (shape) => [
          shape.image,
          `data:image/png;base64,${(await readFile(projectPath(`src/assets/clawd/${shape.image}.png`))).toString("base64")}`,
        ]),
      ),
    );
    const boardWidth = (await page.locator("#board").boundingBox())!.width;
    for (let i = 0; i < shapes.length; i++) {
      await test.step(`積み上げ ${i + 1} / ${shapes.length}`, async () => {
        const held = page.locator(".stack-held");
        await expectFits(page, ".stack-held, .stack-next-wrap");
        const name = (await held.getAttribute("data-image"))!;
        seen.add(name);
        const shape = shapes.find((shape) => shape.image === name)!;
        expect(
          shape,
          "Each held illustration must be in the published set",
        ).toBeDefined();
        const mirrored = await held.locator("canvas").evaluate(
          async (canvas: HTMLCanvasElement, { source, crop }) => {
            const image = new Image();
            image.src = source;
            await image.decode();
            const [left, top, right, bottom] = crop;
            if (canvas.width !== right - left || canvas.height !== bottom - top)
              return null;
            const pixels = canvas
              .getContext("2d")!
              .getImageData(0, 0, canvas.width, canvas.height).data;
            for (const mirrored of [false, true]) {
              const expected = document.createElement("canvas");
              expected.width = canvas.width;
              expected.height = canvas.height;
              const context = expected.getContext("2d")!;
              // Read the source crop independently; reflect the comparison coordinates.
              context.drawImage(
                image,
                left,
                top,
                expected.width,
                expected.height,
                0,
                0,
                expected.width,
                expected.height,
              );
              const reference = context.getImageData(
                0,
                0,
                expected.width,
                expected.height,
              ).data;
              let equal = true;
              for (let y = 0; y < canvas.height && equal; y++)
                for (let x = 0; x < canvas.width && equal; x++) {
                  const actual = (y * canvas.width + x) * 4;
                  const index =
                    (y * canvas.width + (mirrored ? canvas.width - x - 1 : x)) *
                    4;
                  for (let channel = 0; channel < 4; channel++)
                    if (
                      pixels[actual + channel] !== reference[index + channel]
                    ) {
                      equal = false;
                      break;
                    }
                }
              if (equal) return mirrored;
            }
            return null;
          },
          { source: sourceImages[name], crop: shape.crop },
        );
        expect(
          mirrored,
          "Canvas must show the declared source illustration, cropped and optionally reflected",
        ).not.toBeNull();
        reflections.add(mirrored!);
        const before = (await held.boundingBox())!;
        expect(
          before.width / ((shape.width * boardWidth) / 400),
        ).toBeGreaterThanOrEqual(0.8 - 0.001);
        expect(
          before.width / ((shape.width * boardWidth) / 400),
        ).toBeLessThanOrEqual(1.2 + 0.001);
        expect(before.height / before.width).toBeCloseTo(
          shape.height / shape.width,
          2,
        );
        expect(
          await held.locator("canvas").evaluate((canvas: HTMLCanvasElement) => {
            const data = canvas
              .getContext("2d")!
              .getImageData(0, 0, canvas.width, canvas.height).data;
            return data.some((value, index) => index % 4 === 3 && value > 0);
          }),
          "Held artwork must not be empty",
        ).toBe(true);
        const sprite = await held
          .locator("canvas")
          .evaluate((canvas: HTMLCanvasElement) => canvas.toDataURL());
        const preview = await page
          .locator(".stack-next")
          .evaluate((canvas: HTMLCanvasElement) => canvas.toDataURL());
        await activate(page, ".stack-held");
        const dropped = page.locator(".stack-piece").last();
        expect(
          await dropped.evaluate((canvas: HTMLCanvasElement) =>
            canvas.toDataURL(),
          ),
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
        await expect(page.locator("body")).toHaveAttribute(
          "data-cycle",
          "playing",
        );
      });
    }
    expect([...seen].sort()).toEqual(shapes.map((shape) => shape.image).sort());
    expect([...reflections].sort()).toEqual([false, true]);
  },
);

test(
  "積み上げはマウスで横へ運び、離すと落下する",
  { tag: "@layout" },
  async ({ page }) => {
    await open(page, "stack");
    const held = page.locator(".stack-held");
    const before = (await held.boundingBox())!;
    const field = (await page.locator("#board").boundingBox())!;
    await page.mouse.move(
      before.x + before.width / 2,
      before.y + before.height / 2,
    );
    await page.mouse.down();
    await expect(held).toBeVisible();
    await page.mouse.move(
      field.x + field.width * 0.15,
      before.y + before.height / 2,
      { steps: 5 },
    );
    await page.clock.runFor(500);
    await expect
      .poll(async () => (await held.boundingBox())!.x)
      .toBeLessThan(before.x - field.width * 0.1);
    await page.mouse.up();
    await expect(held).toBeHidden();
    await nextStackShape(page);
    await expect(page.locator("#status")).toContainText("落ちた：1体");
    await expect(held).toBeVisible();
  },
);
