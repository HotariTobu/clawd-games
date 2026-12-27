import { expectFits } from "./layout";
import { expect } from "@playwright/test";
import { Moving, generatedRooms } from "../../src/games/move/model";
import type { BrowserScenario } from "./harness";

export const move: BrowserScenario = async (suite) => {
  const { open, activate, completed, restart, start } = suite;
  const page = await open("move");
  await page.clock.runFor(7000);
  await restart(page);
  await page.clock.runFor(5000);
  await start(page);
  const rooms = generatedRooms(() => 0);
  for (const [round, room] of rooms.entries()) {
    suite.step(`move: room ${round + 1}/${rooms.length}`);
    await expect(page.locator("#status")).toHaveText(
      `${round + 1} / ${rooms.length}部屋 · 0 / ${room.pieces.length}体`,
    );
    await expectFits(page, "#status, .move-piece, .move-room, .rotation-zone");
    await page.clock.runFor(1250);
    const model = new Moving(room, () => 0),
      solution = model.solve()!;
    for (const [i, placement] of solution.entries()) {
      await activate(page, `[data-piece="${i}"]`);
      if (model.rotations[i] !== placement.rotated) {
        await activate(page, ".rotation-zone");
        await activate(page, `[data-piece="${i}"]`);
      }
      await activate(
        page,
        `[data-cell="${placement.y * room.width + placement.x}"]`,
      );
    }
    // The solver chooses inputs only; visible geometry is the independent oracle.
    const packed = await page.locator(".move-piece").evaluateAll((pieces) => {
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
  }
  await expect(page.locator(".cycle-result output")).toHaveText(
    "かかった時間：6秒",
  );
  await completed(page, "move");
};

export const moveDrag: BrowserScenario = async ({ open }) => {
  const page = await open("move");
  const piece = page.locator('[data-piece="0"]');
  const cell = page.locator('[data-cell="0"]');
  const rotation = await piece.getAttribute("data-rotated");
  const grab = (await piece.boundingBox())!;
  const target = (await cell.boundingBox())!;
  const offset = { x: grab.width * 0.3, y: grab.height * 0.3 };
  await page.mouse.move(grab.x + offset.x, grab.y + offset.y);
  await page.mouse.down();
  await page.mouse.move(target.x + offset.x, target.y + offset.y, { steps: 5 });
  await expect(page.locator(".move-preview")).toHaveAttribute(
    "data-valid",
    "true",
  );
  await page.mouse.up();
  await expect(piece).toHaveAttribute("data-placed", "true");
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
  await expect(piece).toHaveAttribute(
    "data-rotated",
    String(rotation !== "true"),
  );
  const rotated = (await piece.boundingBox())!;
  expect(rotated.width).toBeCloseTo(placed.height, 0);
  expect(rotated.height).toBeCloseTo(placed.width, 0);
  await expect(piece).toHaveAttribute("data-placed", "false");
};
