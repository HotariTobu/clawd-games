import { expect, test } from "bun:test";
import { Moving, rooms, generatedRooms } from "../src/games/move/model";
import { seededRandom } from "./helpers/random";

test("お引っ越しの全部屋は重ならず埋められる", () => {
  function solve(game: Moving, index = 0): boolean {
    if (index === game.room.pieces.length) return game.complete;
    for (const rotated of [false, true]) {
      game.rotations[index] = rotated;
      for (let y = 0; y < game.room.height; y++)
        for (let x = 0; x < game.room.width; x++) {
          if (game.place(index, x, y)) {
            if (solve(game, index + 1)) return true;
            game.remove(index);
          }
        }
    }
    return false;
  }
  for (const room of rooms) expect(solve(new Moving(room, () => 0))).toBe(true);
});
test("お引っ越しは壁越え・重なりを拒否し、回転して収まるなら位置を保つ", () => {
  const game = new Moving(rooms[0], () => 0);
  game.rotations.fill(false);
  expect(game.place(0, 0, 0)).toBe(true);
  expect(game.place(1, 0, 0)).toBe(false);
  expect(game.place(1, 3, 0)).toBe(false);
  game.rotate(0);
  expect(game.placements[0]).toEqual({ x: 0, y: 0, rotated: true });
  expect(game.dimensions(0)).toEqual({ width: 3, height: 1 });
});

test("残りが置けない合法配置と、解のある配置を区別する", () => {
  const game = new Moving(rooms[0], () => 0);
  game.rotations.fill(false);
  expect(game.solve()).not.toBeNull();
  game.rotations[0] = true;
  expect(game.place(0, 0, 1)).toBe(true);
  expect(game.solve()).toBeNull();
  game.placements.fill(null);
  const solution = game.solve()!;
  for (const [i, p] of solution.entries()) {
    game.rotations[i] = p.rotated;
    expect(game.place(i, p.x, p.y)).toBe(true);
    expect(game.solve()).not.toBeNull();
  }
  expect(game.complete).toBe(true);
});
test("衝突マスは重なりとはみ出しを返し、同じピース自身を除外する", () => {
  const game = new Moving(rooms[0], () => 0);
  game.rotations.fill(false);
  game.place(0, 0, 0);
  expect(game.conflicts(0, 0, 0)).toEqual([]);
  expect(game.conflicts(1, 0, 0)).toEqual([{ x: 0, y: 0 }]);
  expect(game.conflicts(1, 3, 0)).toEqual([
    { x: 4, y: 0 },
    { x: 5, y: 0 },
  ]);
});

test("乱数シードを変えると異なる部屋が生成され、どの部屋も解を持つ", () => {
  const signatures = new Set<string>();
  for (let seed = 1; seed <= 120; seed++) {
    const random = seededRandom(seed);
    const rooms = generatedRooms(random);
    signatures.add(
      JSON.stringify(
        rooms.map((r) => r.pieces.map((p) => [p.width, p.height])),
      ),
    );
    rooms.forEach((room) => {
      const game = new Moving(room, random),
        solution = game.solve();
      expect(solution).not.toBeNull();
      solution!.forEach((p, i) => {
        game.rotations[i] = p.rotated;
        expect(game.place(i, p.x, p.y)).toBe(true);
      });
      expect(game.complete).toBe(true);
    });
  }
  expect(signatures.size).toBeGreaterThan(100);
});

test("生成した家具は部屋と面積が一致し、隙間なく配置できる", () => {
  for (const random of [() => 0, () => 0.9, seededRandom(42)]) {
    const furnished = generatedRooms(random);
    furnished.forEach((room, i) => {
      expect(room.pieces.reduce((sum, p) => sum + p.width * p.height, 0)).toBe(
        room.width * room.height,
      );
      expect(room.pieces.length).toBe(rooms[i].pieces.length);
      expect(new Moving(room, () => 0).solve()).not.toBeNull();
    });
  }
});
