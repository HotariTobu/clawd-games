import { expect, test } from "bun:test";
import { join } from "node:path";
import { rm } from "node:fs/promises";
import { chromium } from "@playwright/test";
import { withProject } from "./helpers/project";
import { characters } from "../src/shared/characters";
import { animations } from "../src/shared/animations";
import { shapes } from "../src/games/stack/shapes";
import { artifactDirectory, environment } from "./helpers/diagnostics";
import { projectPath } from "../scripts/lib/paths";

type Rect = readonly [number, number, number, number];

for (const [script, output, exported] of [
  ["generate-stack-outlines.ts", "src/games/stack/outlines.ts", "outlines"],
  [
    "generate-find-silhouettes.ts",
    "src/games/find/silhouettes.ts",
    "silhouettes",
  ],
] as const) {
  test(`${output}は既存出力なしで生成でき、保存済み・再生成の輪郭が絵柄と動きに沿う`, async () => {
    await withProject(async (directory, run) => {
      const file = join(directory, output);
      const stored: Record<string, Rect[]> = (
        await import(projectPath(output))
      )[exported];
      await rm(file);
      await run(script);
      const generated: Record<string, Rect[]> = (await import(file))[exported];
      const subjects =
        exported === "silhouettes"
          ? characters
              .filter((character) => character.meadow)
              .map((character) => ({
                image: character.image,
                files: [
                  ...new Set([
                    character.image,
                    ...(character.animation
                      ? animations[character.animation].map((frame) => frame[0])
                      : []),
                  ]),
                ],
                crop: [0, 0, 160, 160] as readonly number[],
                motion: character.animation ? "" : character.motion,
              }))
          : shapes.map((shape) => ({
              image: shape.image,
              files: [
                ["clawd-chained", "clawd-limited"].includes(shape.image)
                  ? "clawd"
                  : shape.image,
              ],
              crop: shape.crop,
              motion: "",
            }));
      const browser = await chromium.launch({ headless: true });
      try {
        const page = await browser.newPage();
        await page.addStyleTag({
          content: await Bun.file(projectPath("src/shared/style.css")).text(),
        });
        for (const [source, outlines] of Object.entries({
          stored,
          generated,
        })) {
          expect(Object.keys(outlines).sort()).toEqual(
            subjects.map((subject) => subject.image).sort(),
          );
          for (const subject of subjects) {
            const label = `${source}: ${subject.image}`;
            const boxes = outlines[subject.image];
            expect(boxes.length, label).toBeGreaterThan(0);
            for (const box of boxes) {
              expect(box.length, label).toBe(4);
              expect(box.every(Number.isFinite), label).toBe(true);
              const [left, top, right, bottom] = box;
              expect(left, label).toBeGreaterThanOrEqual(0);
              expect(top, label).toBeGreaterThanOrEqual(0);
              expect(right, label).toBeLessThanOrEqual(1);
              expect(bottom, label).toBeLessThanOrEqual(1);
              expect(right, label).toBeGreaterThan(left);
              expect(bottom, label).toBeGreaterThan(top);
            }
            const pngs = await Promise.all(
              subject.files.map(async (image) =>
                Buffer.from(
                  await Bun.file(
                    join(directory, "src/assets/clawd", `${image}.png`),
                  ).arrayBuffer(),
                ).toString("base64"),
              ),
            );
            const result = await page.evaluate(
              async ({ pngs, boxes, crop, motion, exported }) => {
                const [left, top, right, bottom] = crop;
                const width = right - left,
                  height = bottom - top;
                const union = new Uint8Array(width * height);
                const canvas = document.createElement("canvas");
                canvas.width = width;
                canvas.height = height;
                const context = canvas.getContext("2d")!;
                for (const png of pngs) {
                  const image = new Image();
                  image.src = `data:image/png;base64,${png}`;
                  await image.decode();
                  image.style.width = `${width}px`;
                  image.style.height = `${height}px`;
                  image.dataset.motion = motion;
                  document.body.append(image);
                  const animation = image.getAnimations()[0];
                  animation?.pause();
                  if (motion && !animation)
                    throw new Error(`Missing CSS animation: ${motion}`);
                  const duration = animation
                    ? Number(animation.effect!.getTiming().duration)
                    : 0;
                  // Sample the actual shared CSS, rather than duplicating its pose equations.
                  for (let step = 0; step <= (animation ? 40 : 0); step++) {
                    if (animation)
                      animation.currentTime = (duration * step) / 40;
                    const style = getComputedStyle(image);
                    const [ox, oy] = style.transformOrigin
                      .split(" ")
                      .map(parseFloat);
                    const [tx, ty = "0"] =
                      style.translate === "none"
                        ? ["0", "0"]
                        : style.translate.split(" ");
                    const translate = (value: string, size: number) =>
                      parseFloat(value) *
                      (value.endsWith("%") ? size / 100 : 1);
                    const scales =
                      style.scale === "none"
                        ? [1, 1]
                        : style.scale.split(" ").map(Number);
                    context.resetTransform();
                    context.clearRect(0, 0, width, height);
                    context.translate(
                      ox + translate(tx, width),
                      oy + translate(ty, height),
                    );
                    context.rotate(
                      style.rotate === "none"
                        ? 0
                        : (parseFloat(style.rotate) * Math.PI) / 180,
                    );
                    context.scale(scales[0], scales[1] ?? scales[0]);
                    context.translate(-ox, -oy);
                    context.drawImage(image, -left, -top);
                    const pixels = context.getImageData(
                      0,
                      0,
                      width,
                      height,
                    ).data;
                    for (let i = 0; i < union.length; i++)
                      union[i] = Math.max(union[i], pixels[i * 4 + 3]);
                  }
                  image.remove();
                }
                let solid = 0,
                  uncovered = 0,
                  excess = 0;
                const contains = (x: number, y: number) =>
                  boxes.some(
                    ([l, t, r, b]) => x >= l && x < r && y >= t && y < b,
                  );
                // Meadow rectangles quantize the pose union to 4px cells. A cell
                // may include up to 3px of neighbouring transparency, not arbitrary blank space.
                const margin = exported === "silhouettes" ? 3 : 0;
                for (let y = 0; y < height; y++)
                  for (let x = 0; x < width; x++) {
                    const covered = contains(
                      (x + 0.5) / width,
                      (y + 0.5) / height,
                    );
                    if (union[y * width + x] >= 128) {
                      solid++;
                      if (!covered) uncovered++;
                    }
                    if (!covered) continue;
                    let nearby = false;
                    for (
                      let yy = Math.max(0, y - margin);
                      yy <= Math.min(height - 1, y + margin) && !nearby;
                      yy++
                    )
                      for (
                        let xx = Math.max(0, x - margin);
                        xx <= Math.min(width - 1, x + margin);
                        xx++
                      )
                        if (
                          union[yy * width + xx] >=
                          (exported === "silhouettes" ? 16 : 128)
                        ) {
                          nearby = true;
                          break;
                        }
                    if (!nearby) excess++;
                  }
                return { solid, uncovered, excess };
              },
              {
                pngs,
                boxes,
                crop: subject.crop,
                motion: subject.motion,
                exported,
              },
            );
            expect(result.solid, label).toBeGreaterThan(0);
            expect(
              result.uncovered,
              `${label}: visible artwork outside collision outline`,
            ).toBe(0);
            expect(
              result.excess,
              `${label}: collision outline extends beyond artwork and its cell margin`,
            ).toBe(0);
          }
        }
      } catch (error) {
        const artifacts = await artifactDirectory("clawd-generation-");
        await Bun.write(
          join(artifacts, "generated.ts"),
          await Bun.file(file).text(),
        );
        console.error(
          `[generation] FAIL ${output}; environment=${JSON.stringify(environment())}; artifacts=${artifacts}`,
        );
        throw error;
      } finally {
        await browser.close();
      }
    });
  }, 30_000);
}
