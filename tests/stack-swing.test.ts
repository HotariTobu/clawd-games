import { expect, test } from "bun:test";
import { Swing } from "../src/games/stack/swing";
import { StackWorld } from "../src/games/stack/world";
import { shapes } from "../src/games/stack/shapes";
test("支点を動かすと遅れて振れ、止めても揺れが続く", () => {
  const swing = new Swing();
  swing.target = 290;
  swing.step(1 / 60);
  expect(swing.pivot).toBeLessThan(290);
  expect(swing.angle).toBeLessThan(0);
  expect(swing.x).toBeLessThan(swing.pivot);
  let left = false,
    right = false;
  for (let i = 0; i < 360; i++) {
    swing.step(1 / 60);
    if (i > 120) {
      left ||= swing.angle < -0.01;
      right ||= swing.angle > 0.01;
    }
  }
  expect(left && right).toBe(true);
  expect(Math.abs(swing.angle)).toBeLessThan(0.65);
});
test("落下開始に振り子の位置・速度・回転を引き継ぐ", () => {
  const swing = new Swing();
  swing.target = 260;
  for (let i = 0; i < 20; i++) swing.step(1 / 60);
  const world = new StackWorld();
  const body = world.drop(shapes[0], swing.x, -200, {
    vx: swing.vx,
    vy: swing.vy,
    angle: -swing.angle,
    angularVelocity: -swing.angularVelocity,
  });
  expect(body.position.x).toBeCloseTo(swing.x);
  expect(body.velocity.x * 60).toBeCloseTo(swing.vx);
  expect(body.velocity.y * 60).toBeCloseTo(swing.vy);
  expect(body.angle).toBeCloseTo(-swing.angle);
  expect(body.angularVelocity * 60).toBeCloseTo(-swing.angularVelocity);
  world.dispose();
});

test("横移動しなければ初期状態から揺れない", () => {
  const swing = new Swing();
  for (let i = 0; i < 3600; i++) swing.step(1 / 60);
  expect(swing.x).toBe(200);
  expect(swing.angle).toBe(0);
  expect(swing.vx).toBe(0);
  expect(swing.angularVelocity).toBe(0);
});

test("振り子の位置と速度は既知の角度・角速度から決まる", () => {
  const swing = new Swing();
  swing.pivot = 220;
  swing.pivotVelocity = 12;
  swing.angle = Math.PI / 6;
  swing.angularVelocity = 0.5;
  expect(swing.x).toBeCloseTo(244);
  expect(swing.y).toBeCloseTo(24 * Math.sqrt(3));
  expect(swing.vx).toBeCloseTo(12 + 12 * Math.sqrt(3));
  expect(swing.vy).toBeCloseTo(-12);
});
