import { expect, test } from "bun:test";
import {
  Moving,
  generatedRooms,
  type Room,
  type Placement,
} from "../src/games/move/model";
import { seededRandom } from "./helpers/random";

const room: Room = {
  width: 4,
  height: 3,
  pieces: [
    { width: 1, height: 3, image: "clawd-dede" },
    { width: 3, height: 1, image: "clawd-gunyari" },
    { width: 2, height: 2, image: "clawd" },
    { width: 1, height: 2, image: "clawd-de" },
  ],
};

function expectPacking(room: Room, placements: readonly Placement[]) {
  expect(placements.length).toBe(room.pieces.length);
  const cells = new Set<string>();
  for (const [index, placement] of placements.entries()) {
    const piece = room.pieces[index];
    const width = placement.rotated ? piece.height : piece.width;
    const height = placement.rotated ? piece.width : piece.height;
    for (let dy = 0; dy < height; dy++)
      for (let dx = 0; dx < width; dx++) {
        const x = placement.x + dx,
          y = placement.y + dy;
        expect(x).toBeGreaterThanOrEqual(0);
        expect(y).toBeGreaterThanOrEqual(0);
        expect(x).toBeLessThan(room.width);
        expect(y).toBeLessThan(room.height);
        expect(cells.has(`${x},${y}`)).toBe(false);
        cells.add(`${x},${y}`);
      }
  }
  expect(cells.size).toBe(room.width * room.height);
}

test("お引っ越しは壁越え・重なりを拒否し、回転して収まるなら位置を保つ", () => {
  const game = new Moving(room, () => 0);
  game.rotations.fill(false);
  expect(game.place(0, 0, 0)).toBe(true);
  expect(game.place(1, 0, 0)).toBe(false);
  expect(game.place(1, 3, 0)).toBe(false);
  game.rotate(0);
  expect(game.placements[0]).toEqual({ x: 0, y: 0, rotated: true });
  expect(game.dimensions(0)).toEqual({ width: 3, height: 1 });
});

test("残りが置けない合法配置と、解のある配置を区別する", () => {
  const game = new Moving(room, () => 0);
  game.rotations.fill(false);
  expect(game.solve()).not.toBeNull();
  game.rotations[0] = true;
  expect(game.place(0, 0, 1)).toBe(true);
  expect(game.solve()).toBeNull();
  game.placements.fill(null);
  const before = structuredClone({
    placements: game.placements,
    rotations: game.rotations,
  });
  const solution = game.solve()!;
  expect({ placements: game.placements, rotations: game.rotations }).toEqual(
    before,
  );
  for (const [i, p] of solution.entries()) {
    game.rotations[i] = p.rotated;
    expect(game.place(i, p.x, p.y)).toBe(true);
    expect(game.solve()).not.toBeNull();
  }
  expect(game.complete).toBe(true);
});
test("衝突マスは重なりとはみ出しを返し、同じピース自身を除外する", () => {
  const game = new Moving(room, () => 0);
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
  const sources = [
    () => 0,
    () => 1 - Number.EPSILON,
    ...Array.from({ length: 120 }, (_, index) => seededRandom(index + 1)),
  ];
  for (const random of sources) {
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
      expectPacking(room, solution!);
      solution!.forEach((p, i) => {
        game.rotations[i] = p.rotated;
        expect(game.place(i, p.x, p.y)).toBe(true);
      });
      expect(game.complete).toBe(true);
    });
  }
  expect(signatures.size).toBeGreaterThan(1);
});
