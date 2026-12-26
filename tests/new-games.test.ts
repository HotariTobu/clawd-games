import { expect, test } from "bun:test";
import { Hide } from "../src/games/hide/model";
import {
  generatedCushions,
  launchPoint,
  landed,
  trajectory,
  velocity,
} from "../src/games/launch/model";
import { Moving, rooms } from "../src/games/move/model";

test("かくれんぼは箱の入れ替えを追跡し、間違いでも同じ段階を再挑戦", () => {
  const game = new Hide(() => 0.3);
  game.begin();
  const target = game.target;
  for (let i = 0; i < 10; i++) game.swap();
  expect([...game.order].sort((a, b) => a - b)).toEqual([0, 1, 2]);
  expect(game.target).toBe(target);
  game.phase = "guess";
  expect(game.guess((target + 1) % 3)).toBe(false);
  game.next();
  expect(game.round).toBe(1);
  for (let i = 1; i <= 6; i++) {
    game.phase = "guess";
    expect(game.guess(game.target)).toBe(true);
    game.next();
  }
  expect(String(game.phase)).toBe("complete");
});
test("ランダムな全クッションは画面内に収まり、下降中に届く", () => {
  const signatures = new Set<string>();
  for (let seed = 0; seed < 202; seed++) {
    let state = seed;
    const random = () => {
      if (seed === 200) return 0;
      if (seed === 201) return 1 - Number.EPSILON;
      state = (state * 1664525 + 1013904223) >>> 0;
      return state / 2 ** 32;
    };
    const cushions = generatedCushions(random);
    signatures.add(JSON.stringify(cushions));
    expect(cushions.length).toBe(5);
    for (const cushion of cushions) {
      expect(cushion.x - cushion.width / 2).toBeGreaterThan(0);
      expect(cushion.x + cushion.width / 2).toBeLessThan(1);
      const pull = {
        x: -(cushion.x - 0.19) / 3.8,
        y: (0.69 + 0.82 / 2 - cushion.y) / 3.8,
      };
      expect(Math.hypot(pull.x, pull.y)).toBeLessThan(0.19);
      const speed = velocity(pull);
      expect(
        landed(
          trajectory(speed, 0.99, launchPoint(pull)),
          trajectory(speed, 1.01, launchPoint(pull)),
          cushion,
        ),
      ).toBe(true);
      // Keyboard's discrete aim steps must also offer a solution.
      let reachable = false;
      for (let dx = -15; dx <= 0 && !reachable; dx++)
        for (let dy = 0; dy <= 15; dy++) {
          const aim = {
            x: Math.max(-0.18, Math.min(0, dx * 0.012)),
            y: Math.max(0, Math.min(0.18, dy * 0.012)),
          };
          const v = velocity(aim);
          const length = Math.hypot(aim.x, aim.y),
            scale = Math.min(1, 0.19 / length);
          const start = launchPoint({ x: aim.x * scale, y: aim.y * scale });
          const disc = v.y * v.y + 2 * 0.82 * (cushion.y - start.y);
          if (disc < 0) continue;
          const t = (-v.y + Math.sqrt(disc)) / 0.82;
          if (
            landed(
              trajectory(v, t - 0.008, start),
              trajectory(v, t + 0.008, start),
              cushion,
            )
          )
            reachable = true;
        }
      expect(reachable).toBe(true);
    }
  }
  expect(signatures.size).toBe(202);
});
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
  for (const room of rooms) expect(solve(new Moving(room))).toBe(true);
});
test("お引っ越しは壁越え・重なりを拒否し、回転して収まるなら位置を保つ", () => {
  const game = new Moving(rooms[0]);
  game.rotations.fill(false);
  expect(game.place(0, 0, 0)).toBe(true);
  expect(game.place(1, 0, 0)).toBe(false);
  expect(game.place(1, 3, 0)).toBe(false);
  game.rotate(0);
  expect(game.placements[0]).toEqual({ x: 0, y: 0, rotated: true });
  expect(game.dimensions(0)).toEqual({ width: 3, height: 1 });
});

test("残りが置けない合法配置と、解のある配置を区別する", () => {
  const game = new Moving(rooms[0]);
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
  const game = new Moving(rooms[0]);
  game.rotations.fill(false);
  game.place(0, 0, 0);
  expect(game.conflicts(0, 0, 0)).toEqual([]);
  expect(game.conflicts(1, 0, 0)).toEqual([{ x: 0, y: 0 }]);
  expect(game.conflicts(1, 3, 0)).toEqual([
    { x: 4, y: 0 },
    { x: 5, y: 0 },
  ]);
});
