import { expect, test } from "bun:test";
import { arrange, dropCell } from "../src/games/move/layout";
import { Moving, rooms } from "../src/games/move/model";
test("全回転の組合せで部屋と手元のマスサイズが同じで画面内に収まる", () => {
  for (const [width, height] of [
    [350, 650],
    [288, 390],
    [780, 220],
    [900, 650],
  ]) {
    for (const room of rooms) {
      for (let mask = 0; mask < 2 ** room.pieces.length; mask++) {
        const game = new Moving(room, () => 0);
        game.rotations = room.pieces.map((_, i) => !!(mask & (1 << i)));
        const sizes = room.pieces.map((_, i) => game.dimensions(i));
        const layout = arrange(width, height, room, sizes);
        expect(layout.cell).toBeGreaterThan(0);
        expect(layout.room.width).toBe(room.width * layout.cell);
        expect(layout.room.x + layout.room.width / 2).toBe(width / 2);
        expect(layout.room.y + layout.room.height / 2).toBe(height / 2);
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
