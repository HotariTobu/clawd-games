import { expect, test } from "bun:test";
import { StackWorld } from "../src/games/stack/world";
import { shapes, stackPieces } from "../src/games/stack/shapes";
test("中央に落としたClawdは床で止まり、違う形も積める", () => {
  const world = new StackWorld();
  world.drop(shapes[0], 200, -200);
  for (let i = 0; i < 240; i++) world.step();
  expect(world.settled).toBe(true);
  world.drop(shapes[3], 200, -250);
  for (let i = 0; i < 400; i++) world.step();
  expect(world.settled).toBe(true);
  expect(world.fallen).toBe(0);
  expect(world.blocks[1].body.position.y).toBeLessThan(
    world.blocks[0].body.position.y,
  );
  world.dispose();
});
test("端に落とすと回転して崩れ、台を外すと落下する", () => {
  const world = new StackWorld();
  world.drop(shapes[0], 200, -200);
  for (let i = 0; i < 240; i++) world.step();
  const body = world.drop(shapes[3], 260, -250);
  for (let i = 0; i < 400; i++) world.step();
  expect(Math.abs(body.angle)).toBeGreaterThan(0.2);
  expect(world.fallen).toBeGreaterThan(0);
  world.dispose();
  const miss = new StackWorld();
  miss.drop(shapes[3], 35, -200);
  for (let i = 0; i < 240; i++) miss.step();
  expect(miss.fallen).toBe(1);
  miss.dispose();
});

test("落下は1体ずつ一度だけ数え、除去して積み直せる", () => {
  const world = new StackWorld();
  world.drop(shapes[0], 200, -100);
  for (let i = 0; i < 240; i++) world.step();
  world.markStacked();
  expect(world.stacked).toBe(1);
  world.drop(shapes[3], 10, -200);
  world.drop(shapes[2], 450, -200);
  for (let i = 0; i < 400; i++) world.step();
  expect(world.fallen).toBe(2);
  expect(world.stacked).toBe(1);
  expect(world.blocks.length).toBe(1);
  for (let i = 0; i < 240; i++) world.step();
  expect(world.fallen).toBe(2);
  world.drop(shapes[0], 200, -200);
  for (let i = 0; i < 400; i++) world.step();
  world.markStacked();
  expect(world.stacked).toBe(2);
  expect(world.blocks.length).toBe(2);
  world.dispose();
});

test("透明な余白と耳の間は物理形状に含めず、回転後も輪郭が追従する", async () => {
  const { default: Matter } = await import("matter-js");
  for (const shape of shapes.filter((shape) =>
    ["clawd-panda", "clawd-cat", "clawd-rabbit"].includes(shape.image),
  )) {
    const world = new StackWorld();
    const body = world.drop(shape, 200, -200);
    const block = world.blocks[0];
    const point = (u: number, v: number) => {
      const x = block.spriteOffset.x + (u - 0.5) * shape.width;
      const y = block.spriteOffset.y + (v - 0.5) * shape.height;
      return {
        x:
          body.position.x + x * Math.cos(body.angle) - y * Math.sin(body.angle),
        y:
          body.position.y + x * Math.sin(body.angle) + y * Math.cos(body.angle),
      };
    };
    expect(Matter.Query.point([body], point(0.5, 0.05)).length).toBe(0);
    Matter.Body.setAngle(body, 0.6);
    expect(Matter.Query.point([body], point(0.5, 0.05)).length).toBe(0);
    expect(Matter.Query.point([body], point(0.5, 0.6)).length).toBe(1);
    world.dispose();
  }
});

test("全種類は大小・左右の向きが変わっても落下後に静止または台外へ落ちる", () => {
  for (const base of shapes)
    for (const scale of [0.8, 1.2])
      for (const mirrored of [false, true]) {
        const shape = {
          ...base,
          width: base.width * scale,
          height: base.height * scale,
          mirrored,
        };
        const world = new StackWorld();
        world.drop(shape, 200, -200);
        for (let i = 0; i < 1800; i++) world.step();
        expect(
          world.settled,
          `${shape.image}; scale=${scale}; mirrored=${mirrored}`,
        ).toBe(true);
        expect(world.blocks.length + world.fallen).toBe(1);
        if (world.blocks.length)
          expect(world.blocks[0].body.bounds.max.y).toBeLessThan(2);
        world.dispose();
      }
});

test("同じ絵柄でも倍率と向きが変わり、一巡までは重複しない", () => {
  for (const value of [0, 1 - Number.EPSILON]) {
    const draw = stackPieces(() => value);
    const seen = new Set<string>();
    for (let i = 0; i < shapes.length; i++) {
      const piece = draw();
      seen.add(piece.image);
      const base = shapes.find((shape) => shape.image === piece.image)!;
      expect(piece.width / base.width).toBeCloseTo(value === 0 ? 0.8 : 1.2);
      expect(piece.height / base.height).toBeCloseTo(piece.width / base.width);
      expect(piece.mirrored).toBe(value === 0);
    }
    expect(seen.size).toBe(shapes.length);
  }
});

test("左右非対称の形は拡大・反転・回転しても空きと実体を区別する", async () => {
  const { default: Matter } = await import("matter-js");
  const base = shapes.find((shape) => shape.image === "clawd-noyounamono")!;
  for (const scale of [0.8, 1.2])
    for (const mirrored of [false, true]) {
      const shape = {
        ...base,
        width: base.width * scale,
        height: base.height * scale,
        mirrored,
      };
      const world = new StackWorld();
      const body = world.drop(shape, 200, -200);
      const offset = world.blocks[0].spriteOffset;
      for (const angle of [0, 0.6]) {
        Matter.Body.setAngle(body, angle);
        for (const [u, occupied] of [
          [0.2, !mirrored],
          [0.8, mirrored],
        ] as const) {
          const x = offset.x + (u - 0.5) * shape.width;
          const y = offset.y - 0.4 * shape.height;
          expect(
            Matter.Query.point([body], {
              x: body.position.x + x * Math.cos(angle) - y * Math.sin(angle),
              y: body.position.y + x * Math.sin(angle) + y * Math.cos(angle),
            }).length,
          ).toBe(occupied ? 1 : 0);
        }
      }
      world.dispose();
    }
});

test("合成形状の拡大・反転・回転は既知の位置へ実体を移す", async () => {
  const { default: Matter } = await import("matter-js");
  const { outlines } = await import("../src/games/stack/outlines");
  const previous = outlines.clawd;
  try {
    outlines.clawd = [[0, 0, 0.25, 1]];
    for (const mirrored of [false, true])
      for (const scale of [0.8, 1.2]) {
        const world = new StackWorld();
        try {
          const body = world.drop(
            { ...shapes[0], width: 100 * scale, height: 80 * scale, mirrored },
            200,
            -200,
          );
          const center = { ...body.position };
          // A leftmost quarter has its center 37.5 units left of the sprite anchor.
          expect(center.x).toBeCloseTo(200 + (mirrored ? 37.5 : -37.5) * scale);
          const offset = world.blocks[0].spriteOffset;
          const inside = {
            x: offset.x + (mirrored ? 37.5 : -37.5) * scale,
            y: offset.y,
          };
          const outside = {
            x: offset.x + (mirrored ? -37.5 : 37.5) * scale,
            y: offset.y,
          };
          for (const angle of [0, Math.PI / 2]) {
            Matter.Body.setAngle(body, angle);
            const transform = (point: { x: number; y: number }) => ({
              x:
                center.x +
                point.x * Math.cos(angle) -
                point.y * Math.sin(angle),
              y:
                center.y +
                point.x * Math.sin(angle) +
                point.y * Math.cos(angle),
            });
            expect(Matter.Query.point([body], transform(inside))).toHaveLength(
              1,
            );
            expect(Matter.Query.point([body], transform(outside))).toHaveLength(
              0,
            );
          }
        } finally {
          world.dispose();
        }
      }
  } finally {
    outlines.clawd = previous;
  }
});
