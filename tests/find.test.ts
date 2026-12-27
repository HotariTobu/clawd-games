import { expect, test } from "bun:test";
import { silhouettes } from "../src/games/find/silhouettes";
import { Meadow } from "../src/games/find/world";

import { seededRandom } from "./helpers/random";

const shapes = Array.from({ length: 24 }, (_, i) => ({
  silhouette: Object.values(silhouettes)[i % Object.keys(silhouettes).length],
  mirrored: i % 2 === 0,
}));
function clear(world: Meadow) {
  return world.residents.every((a, i) => {
    if (
      a.x - a.size / 2 < 0 ||
      a.y - a.size / 2 < 0 ||
      a.x + a.size / 2 > world.width ||
      a.y + a.size / 2 > world.height
    )
      return false;
    return world.residents.slice(i + 1).every((b) =>
      a.silhouette!.every(([l, t, r, bottom]) =>
        b.silhouette!.every(([ll, tt, rr, bb]) => {
          const left = a.x + ((a.mirrored ? 1 - r : l) - 0.5) * a.size;
          const right = a.x + ((a.mirrored ? 1 - l : r) - 0.5) * a.size;
          const otherLeft = b.x + ((b.mirrored ? 1 - rr : ll) - 0.5) * b.size;
          const otherRight = b.x + ((b.mirrored ? 1 - ll : rr) - 0.5) * b.size;
          return (
            right <= otherLeft ||
            left >= otherRight ||
            a.y + (bottom - 0.5) * a.size <= b.y + (tt - 0.5) * b.size ||
            a.y + (t - 0.5) * a.size >= b.y + (bb - 0.5) * b.size
          );
        }),
      ),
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
      const world = new Meadow(width, height, 24, seededRandom(seed), shapes);
      expect(world.residents.length).toBe(24);
      expect(clear(world), `${width}x${height}; seed=${seed}`).toBe(true);
    }
  }
});
test("歩いてもぶつからず、休む子は移動しない", () => {
  const world = new Meadow(650, 450, 18, seededRandom(42), shapes);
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
      // This oracle does not call the collision predicate used by movement.
      expect(clear(world), `${width}x${height}; frame=${frame}`).toBe(true);
    }
  }
});
