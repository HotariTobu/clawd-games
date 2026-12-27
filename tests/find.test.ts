import { expect, test } from "bun:test";
import { Meadow } from "../src/games/find/world";

import { seededRandom } from "./helpers/random";

function clear(world: Meadow) {
  return world.residents.every((a, i) => {
    if (
      a.x - a.size / 2 < 0 ||
      a.y - a.size / 2 < 0 ||
      a.x + a.size / 2 > world.width ||
      a.y + a.size / 2 > world.height
    )
      return false;
    return world.residents
      .slice(i + 1)
      .every(
        (b) =>
          Math.abs(a.x - b.x) >= (a.size + b.size) / 2 ||
          Math.abs(a.y - b.y) >= (a.size + b.size) / 2,
      );
  });
}
test("広場は画面内に24人を重ならずに配置する", () => {
  for (const [width, height] of [
    [900, 650],
    [350, 620],
    [288, 340],
    [650, 210],
  ]) {
    for (let seed = 1; seed <= 15; seed++) {
      const world = new Meadow(width, height, 24, seededRandom(seed));
      expect(world.residents.length).toBe(24);
      expect(clear(world)).toBe(true);
    }
  }
});
test("歩いてもぶつからず、休む子は移動しない", () => {
  const world = new Meadow(650, 450, 18, seededRandom(42));
  const initial = world.residents.map((a) => ({ x: a.x, y: a.y }));
  const resting = new Set([0, 2, 4]);
  for (let frame = 0; frame < 1200; frame++) {
    world.step(30, resting);
    if (frame % 100 === 0) expect(clear(world)).toBe(true);
  }
  for (const index of resting) {
    expect(world.residents[index].x).toBe(initial[index].x);
    expect(world.residents[index].y).toBe(initial[index].y);
  }
  expect(
    world.residents.some(
      (a, i) => Math.hypot(a.x - initial[i].x, a.y - initial[i].y) > 5,
    ),
  ).toBe(true);
});

test("透明な余白が重なっても通れ、絵柄の輪郭同士は止まる", async () => {
  const { collides } = await import("../src/games/find/collision");
  const { silhouettes } = await import("../src/games/find/silhouettes");
  const a = { x: 100, y: 100, size: 100, silhouette: silhouettes.clawd };
  expect(collides(a, { ...a, x: 100, y: 160 })).toBe(false);
  expect(collides(a, { ...a, x: 100, y: 145 })).toBe(true);
  const asymmetric = {
    x: 0,
    y: 0,
    size: 100,
    silhouette: [[0, 0.4, 0.2, 0.6]] as const,
  };
  const right = { ...asymmetric, silhouette: [[0.8, 0.4, 1, 0.6]] as const };
  expect(collides(asymmetric, right)).toBe(false);
  expect(collides({ ...asymmetric, mirrored: true }, right)).toBe(true);
});

test("輪郭を使う広場は反転しても画面内を歩き、輪郭同士が衝突しない", async () => {
  const { silhouettes } = await import("../src/games/find/silhouettes");
  const shapes = Array.from({ length: 24 }, (_, i) => ({
    silhouette: Object.values(silhouettes)[i % Object.keys(silhouettes).length],
    mirrored: i % 2 === 0,
  }));
  for (const [width, height] of [
    [900, 650],
    [288, 340],
    [650, 210],
  ]) {
    const world = new Meadow(width, height, 24, seededRandom(42), shapes);
    expect(world.residents.length).toBe(24);
    for (let frame = 0; frame < 500; frame++) {
      world.step(30, new Set());
      if (frame % 20 !== 0) continue;
      const boxes = world.residents.map((resident) =>
        resident.silhouette!.map(([l, t, r, b]) => [
          resident.x + ((resident.mirrored ? 1 - r : l) - 0.5) * resident.size,
          resident.y + (t - 0.5) * resident.size,
          resident.x + ((resident.mirrored ? 1 - l : r) - 0.5) * resident.size,
          resident.y + (b - 0.5) * resident.size,
        ]),
      );
      for (const [i, resident] of world.residents.entries()) {
        expect(resident.x - resident.size / 2).toBeGreaterThanOrEqual(0);
        expect(resident.y - resident.size / 2).toBeGreaterThanOrEqual(0);
        expect(resident.x + resident.size / 2).toBeLessThanOrEqual(width);
        expect(resident.y + resident.size / 2).toBeLessThanOrEqual(height);
        // Compare world-space rectangles independently of collides(), which
        // is also the movement algorithm's own acceptance predicate.
        for (const other of boxes.slice(i + 1))
          expect(
            boxes[i].some(([l, t, r, b]) =>
              other.some(
                ([ll, tt, rr, bb]) => l < rr && r > ll && t < bb && b > tt,
              ),
            ),
          ).toBe(false);
      }
    }
  }
});
