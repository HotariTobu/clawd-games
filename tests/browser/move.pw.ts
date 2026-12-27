import { test, activate, completed, open, restart, start } from "./harness";
import { expectFits } from "./layout";
import { expect } from "@playwright/test";
import { Moving, type Room } from "../../src/games/move/model";

test(
  "お引っ越しはキー入力で全部屋を完成して再開できる",
  { tag: "@layout" },
  async ({ page }) => {
    await open(page, "move");
    await page.clock.runFor(7000);
    await restart(page);
    await page.clock.runFor(5000);
    await start(page);
    let playingMilliseconds = 0;
    for (let round = 0; round < 3; round++) {
      await test.step(`お引っ越し ${round + 1} / 3`, async () => {
        const room: Room = await page.evaluate(() => {
          const element = document.querySelector<HTMLElement>(".move-room")!;
          const first = document
            .querySelector<HTMLElement>(".room-cell")!
            .getBoundingClientRect();
          const rect = element.getBoundingClientRect();
          return {
            width: Math.round(rect.width / first.width),
            height: Math.round(rect.height / first.height),
            pieces: [
              ...document.querySelectorAll<HTMLElement>(".move-piece"),
            ].map((piece) => {
              const rect = piece.getBoundingClientRect();
              const size = {
                width: Math.round(rect.width / first.width),
                height: Math.round(rect.height / first.height),
              };
              if (piece.dataset.rotated === "true")
                [size.width, size.height] = [size.height, size.width];
              return { ...size, image: "input-only" };
            }),
          };
        });
        await expect(page.locator("#status")).toHaveText(
          `${round + 1} / 3部屋 · 0 / ${room.pieces.length}体`,
        );
        await expectFits(
          page,
          "#status, .move-piece, .move-room, .rotation-zone",
        );
        await page.clock.runFor(1250);
        playingMilliseconds += 1250;
        const model = new Moving(room, () => 0),
          solution = model.solve()!;
        for (const [i, placement] of solution.entries()) {
          await activate(page, `[data-piece="${i}"]`);
          if (
            ((await page
              .locator(`[data-piece="${i}"]`)
              .getAttribute("data-rotated")) ===
              "true") !==
            placement.rotated
          ) {
            await activate(page, ".rotation-zone");
            await activate(page, `[data-piece="${i}"]`);
          }
          await activate(
            page,
            `[data-cell="${placement.y * room.width + placement.x}"]`,
          );
        }
        // The solver chooses inputs only; visible geometry is the independent oracle.
        const packed = await page
          .locator(".move-piece")
          .evaluateAll((pieces) => {
            const room = document
              .querySelector(".move-room")!
              .getBoundingClientRect();
            return pieces.map((piece) => {
              const rect = piece.getBoundingClientRect();
              return {
                x: rect.left - room.left,
                y: rect.top - room.top,
                width: rect.width,
                height: rect.height,
                roomWidth: room.width,
                roomHeight: room.height,
              };
            });
          });
        let area = 0;
        for (const [i, rect] of packed.entries()) {
          expect(rect.x).toBeGreaterThanOrEqual(-1);
          expect(rect.y).toBeGreaterThanOrEqual(-1);
          expect(rect.x + rect.width).toBeLessThanOrEqual(rect.roomWidth + 1);
          expect(rect.y + rect.height).toBeLessThanOrEqual(rect.roomHeight + 1);
          area += rect.width * rect.height;
          for (const other of packed.slice(i + 1))
            expect(
              rect.x < other.x + other.width - 1 &&
                rect.x + rect.width > other.x + 1 &&
                rect.y < other.y + other.height - 1 &&
                rect.y + rect.height > other.y + 1,
              "Placed pieces must not overlap",
            ).toBe(false);
        }
        expect(
          Math.abs(area - packed[0].roomWidth * packed[0].roomHeight),
        ).toBeLessThan(1);
        await page.clock.runFor(1000);
        if (round < 2) playingMilliseconds += 1000;
      });
    }
    await expect(page.locator(".cycle-result output")).toHaveText(
      `かかった時間：${Math.ceil(playingMilliseconds / 1000)}秒`,
    );
    await completed(page, async () => {
      const piece = page.locator('[data-piece="0"]');
      await expect(page.locator("#status")).toHaveText("1 / 3部屋 · 0 / 4体");
      const before = (await piece.boundingBox())!;
      await activate(page, '[data-piece="0"]');
      await activate(page, ".rotation-zone");
      await expect
        .poll(async () => {
          const after = (await piece.boundingBox())!;
          return Math.max(
            Math.abs(after.width - before.height),
            Math.abs(after.height - before.width),
          );
        })
        .toBeLessThan(1);
      await activate(page, '[data-piece="0"]');
      await activate(page, '[data-cell="0"]');
      await expect(page.locator("#status")).toHaveText("1 / 3部屋 · 1 / 4体");
    });
  },
);

test(
  "お引っ越しはマウスで配置し、回転ゾーンへ運ぶと回転する",
  { tag: "@layout" },
  async ({ page }) => {
    await open(page, "move");
    const piece = page.locator('[data-piece="0"]');
    const cell = page.locator('[data-cell="0"]');
    const grab = (await piece.boundingBox())!;
    const target = (await cell.boundingBox())!;
    const offset = { x: grab.width * 0.3, y: grab.height * 0.3 };
    await page.mouse.move(grab.x + offset.x, grab.y + offset.y);
    await page.mouse.down();
    await page.mouse.move(target.x + offset.x, target.y + offset.y, {
      steps: 5,
    });
    await expect(page.locator(".move-preview")).toBeVisible();
    await expect
      .poll(async () => {
        const preview = (await page.locator(".move-preview").boundingBox())!;
        return Math.max(
          Math.abs(preview.x - target.x),
          Math.abs(preview.y - target.y),
        );
      })
      .toBeLessThan(1);
    await page.mouse.up();
    await expect(page.locator("#status")).toHaveText("1 / 3部屋 · 1 / 4体");
    const placed = (await piece.boundingBox())!;
    expect(Math.abs(placed.x - target.x)).toBeLessThan(1);
    expect(Math.abs(placed.y - target.y)).toBeLessThan(1);
    const zone = (await page.locator(".rotation-zone").boundingBox())!;
    await page.mouse.move(placed.x + offset.x, placed.y + offset.y);
    await page.mouse.down();
    await page.mouse.move(zone.x + zone.width / 2, zone.y + zone.height / 2, {
      steps: 5,
    });
    await page.mouse.up();
    await expect(page.locator("#status")).toHaveText("1 / 3部屋 · 0 / 4体");
    await expect
      .poll(async () => {
        const rotated = (await piece.boundingBox())!;
        return Math.max(
          Math.abs(rotated.width - placed.height),
          Math.abs(rotated.height - placed.width),
        );
      })
      .toBeLessThan(1);
    const rotated = (await piece.boundingBox())!;
    expect(rotated.width).toBeCloseTo(placed.height, 0);
    expect(rotated.height).toBeCloseTo(placed.width, 0);
    await expect(page.locator(".move-preview")).toBeHidden();
  },
);
