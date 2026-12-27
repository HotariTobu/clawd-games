import { test, expect } from "@playwright/test";
import { readFile, rm } from "node:fs/promises";
import { join } from "node:path";
import { withProject } from "./helpers/project";
import { inspectOutline } from "./helpers/outline";
import { environment } from "./helpers/diagnostics";
import { projectPath } from "../scripts/lib/paths";
import { characters } from "../src/shared/characters";
import { animations } from "../src/shared/animations";
import { shapes } from "../src/games/stack/shapes";
type Rect = readonly [number, number, number, number];

for (const [script, output, exported] of [
  ["generate-stack-outlines.ts", "src/games/stack/outlines.ts", "outlines"],
  [
    "generate-find-silhouettes.ts",
    "src/games/find/silhouettes.ts",
    "silhouettes",
  ],
] as const) {
  test(`${output}: 既存出力なしで生成でき、保存済み・再生成の輪郭が絵柄と動きに沿う`, async ({
    page,
    browser,
  }, testInfo) => {
    await withProject(async (directory, run) => {
      const file = join(directory, output);
      const stored: Record<string, Rect[]> = (
        await import(projectPath(output))
      )[exported];
      let generated: Record<string, Rect[]> | undefined;
      try {
        await test.step("既存出力を除いて生成", async () => {
          await rm(file);
          await run(script);
        });
        generated = (await import(file))[exported];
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
                        ? animations[character.animation].map(
                            (frame) => frame[0],
                          )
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

        await page.addStyleTag({
          content: await readFile(projectPath("src/shared/style.css"), "utf8"),
        });
        for (const [source, outlines] of Object.entries({
          stored,
          generated: generated!,
        })) {
          expect(
            Object.keys(outlines).sort(),
            `${source}: outline subjects`,
          ).toEqual(subjects.map((subject) => subject.image).sort());
          for (const subject of subjects) {
            await test.step(`${source}: ${subject.image}`, async () => {
              const label = `${source}: ${subject.image}`;
              const boxes = outlines[subject.image];
              const pngs = await Promise.all(
                subject.files.map(async (image) =>
                  (
                    await readFile(
                      join(directory, "src/assets/clawd", `${image}.png`),
                    )
                  ).toString("base64"),
                ),
              );
              let result:
                Awaited<ReturnType<typeof inspectOutline>> | undefined;
              try {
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

                result = await page.evaluate(inspectOutline, {
                  pngs,
                  boxes,
                  crop: subject.crop,
                  motion: subject.motion,
                  exported,
                });
                expect(result.solid, label).toBeGreaterThan(0);
                expect(
                  result.uncovered,
                  `${label}: visible artwork outside collision outline`,
                ).toBe(0);
                expect(
                  result.excess,
                  `${label}: collision outline extends beyond artwork and its cell margin`,
                ).toBe(0);
              } catch (error) {
                try {
                  const { maskPng, overlayPng, ...measurements } = result ?? {};
                  await testInfo.attach("outline-case", {
                    body: JSON.stringify(
                      {
                        source,
                        subject,
                        boxes,
                        ...measurements,
                        environment: {
                          ...environment(),
                          chromium: browser.version(),
                        },
                      },
                      null,
                      2,
                    ),
                    contentType: "application/json",
                  });
                  for (const [name, png] of [
                    ["mask", maskPng],
                    ["overlay", overlayPng],
                  ] as const)
                    if (png)
                      await testInfo.attach(name, {
                        body: Buffer.from(png.split(",")[1], "base64"),
                        contentType: "image/png",
                      });
                  for (const [index, png] of pngs.entries())
                    await testInfo.attach(`input-${index}`, {
                      body: Buffer.from(png, "base64"),
                      contentType: "image/png",
                    });
                } catch (captureError) {
                  console.error(
                    `Cannot attach outline evidence: ${captureError}`,
                  );
                }
                throw error;
              }
            });
          }
        }
      } catch (error) {
        for (const [name, path] of [
          ["stored.ts", projectPath(output)],
          ["generated.ts", file],
          ["style.css", projectPath("src/shared/style.css")],
          ["generator.ts", projectPath(`scripts/${script}`)],
        ] as const) {
          try {
            await testInfo.attach(name, {
              body: await readFile(path),
              contentType: "text/plain",
            });
          } catch (captureError) {
            console.error(`Cannot attach ${name}: ${captureError}`);
          }
        }
        throw error;
      }
    });
  });
}
