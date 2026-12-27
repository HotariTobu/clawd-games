import { expect, test } from "bun:test";
import { arrange, dropCell } from "../src/games/move/layout";
import { generatedRooms } from "../src/games/move/model";
import { seededRandom } from "./helpers/random";
const rooms = [() => 0, () => 1 - Number.EPSILON, seededRandom(42)].flatMap(
  generatedRooms,
);
test("全回転の組合せで部屋と手元のマスサイズが同じで画面内に収まる", () => {
  for (const [width, height] of [
    [350, 650],
    [288, 390],
    [780, 220],
    [900, 650],
  ]) {
    for (const room of rooms) {
      for (let mask = 0; mask < 2 ** room.pieces.length; mask++) {
        const sizes = room.pieces.map((piece, i) =>
          mask & (1 << i)
            ? { width: piece.height, height: piece.width }
            : { width: piece.width, height: piece.height },
        );
        const layout = arrange(width, height, room, sizes);
        expect(layout.cell).toBeGreaterThan(0);
        expect(layout.room.width).toBe(room.width * layout.cell);
        expect(layout.room.x).toBeGreaterThanOrEqual(0);
        expect(layout.room.y).toBeGreaterThanOrEqual(0);
        expect(layout.room.x + layout.room.width).toBeLessThanOrEqual(width);
        expect(layout.room.y + layout.room.height).toBeLessThanOrEqual(height);
        const base = arrange(width, height, room, room.pieces);
        expect(layout.room).toEqual(base.room);
        expect(layout.slots).toEqual(base.slots);
        for (const [i, rect] of layout.pieces.entries()) {
          expect(rect.width).toBe(sizes[i].width * layout.cell);
          expect(rect.height).toBe(sizes[i].height * layout.cell);
          expect(rect.x).toBeGreaterThanOrEqual(0);
          expect(rect.y).toBeGreaterThanOrEqual(0);
          expect(rect.x + rect.width).toBeLessThanOrEqual(width);
          expect(rect.y + rect.height).toBeLessThanOrEqual(height);
          const others = [layout.room, ...layout.pieces.slice(i + 1)];
          for (const other of others)
            expect(
              rect.x < other.x + other.width &&
                rect.x + rect.width > other.x &&
                rect.y < other.y + other.height &&
                rect.y + rect.height > other.y,
              `viewport=${width}x${height}; room=${room.width}x${room.height}; rotation=${mask}; piece=${i}`,
            ).toBe(false);
        }
      }
    }
  }
});
test("ピースの中央や端をつかんでも同じ配置先にスナップする", () => {
  const room = { x: 20, y: 30, width: 200, height: 150 };
  expect(dropCell({ x: 142, y: 99 }, { x: 22, y: 19 }, room, 50)).toEqual({
    x: 2,
    y: 1,
  });
  expect(dropCell({ x: 169, y: 129 }, { x: 49, y: 49 }, room, 50)).toEqual({
    x: 2,
    y: 1,
  });
});
