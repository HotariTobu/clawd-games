import { projectPath } from "../scripts/lib/paths";
import { expect, test } from "bun:test";
import { StackWorld } from "../src/games/stack/world";
import { shapes } from "../src/games/stack/shapes";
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
  expect(world.engine.world.bodies.length).toBe(3);
  world.dispose();
});

test("透明な余白と耳の間は物理形状に含めず、回転後も輪郭が追従する", async () => {
  const { default: Matter } = await import("matter-js");
  for (const shape of shapes) {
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
    if (["clawd-panda", "clawd-cat", "clawd-rabbit"].includes(shape.image)) {
      expect(Matter.Query.point([body], point(0.5, 0.05)).length).toBe(0);
      Matter.Body.setAngle(body, 0.6);
      expect(Matter.Query.point([body], point(0.5, 0.05)).length).toBe(0);
      expect(Matter.Query.point([body], point(0.5, 0.6)).length).toBe(1);
    }
    expect(body.parts.length).toBeGreaterThan(2);
    world.dispose();
  }
});

test("全10種類の形は異なる画像と有効な切り抜き範囲を持ち、中央に落とすと安定する", async () => {
  expect(new Set(shapes.map((s) => s.image)).size).toBe(10);
  for (const shape of shapes) {
    expect(
      await Bun.file(
        projectPath(`src/assets/clawd/${shape.image}.png`),
      ).exists(),
    ).toBe(true);
    const [l, t, r, b] = shape.crop;
    expect(l).toBeGreaterThanOrEqual(0);
    expect(t).toBeGreaterThanOrEqual(0);
    expect(r).toBeLessThanOrEqual(160);
    expect(b).toBeLessThanOrEqual(160);
    expect(r).toBeGreaterThan(l);
    expect(b).toBeGreaterThan(t);
    const world = new StackWorld();
    world.drop(shape, 200, -200);
    for (let i = 0; i < 400; i++) world.step();
    expect(world.settled).toBe(true);
    expect(world.fallen).toBe(0);
    world.dispose();
  }
});
