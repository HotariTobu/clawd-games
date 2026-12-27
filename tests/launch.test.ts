import { expect, test } from "bun:test";
import {
  generatedCushions,
  launchPoint,
  landed,
  trajectory,
  velocity,
  origin,
  gravity,
} from "../src/games/launch/model";
import { seededRandom } from "./helpers/random";

test("ランダムな全クッションは画面内に収まり、下降中に届く", () => {
  const signatures = new Set<string>();
  for (let seed = 0; seed < 202; seed++) {
    const seeded = seededRandom(seed);
    const random = () => {
      if (seed === 200) return 0;
      if (seed === 201) return 1 - Number.EPSILON;
      return seeded();
    };
    const cushions = generatedCushions(random);
    signatures.add(JSON.stringify(cushions));
    expect(cushions.length).toBe(5);
    for (const cushion of cushions) {
      expect(cushion.y).toBeGreaterThan(0);
      expect(cushion.y).toBeLessThan(1);
      expect(cushion.x - cushion.width / 2).toBeGreaterThan(0);
      expect(cushion.x + cushion.width / 2).toBeLessThan(1);
      const pull = {
        x: -(cushion.x - origin.x) / 3.8,
        y: (origin.y + gravity / 2 - cushion.y) / 3.8,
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
          const start = launchPoint(aim);
          const disc = v.y * v.y + 2 * gravity * (cushion.y - start.y);
          if (disc < 0) continue;
          const t = (-v.y + Math.sqrt(disc)) / gravity;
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
  expect(signatures.size).toBeGreaterThan(1);
});

test("着地は下降中のクッション横断だけを数え、上昇・横外れ・通過済みを拒否する", () => {
  const cushion = { x: 0.5, y: 0.6, width: 0.2 };
  expect(landed({ x: 0.5, y: 0.5 }, { x: 0.5, y: 0.7 }, cushion)).toBe(true);
  expect(landed({ x: 0.5, y: 0.7 }, { x: 0.5, y: 0.5 }, cushion)).toBe(false);
  expect(landed({ x: 0.7, y: 0.5 }, { x: 0.7, y: 0.7 }, cushion)).toBe(false);
  expect(landed({ x: 0.5, y: 0.7 }, { x: 0.5, y: 0.8 }, cushion)).toBe(false);
  expect(landed({ x: 0.5, y: 0.4 }, { x: 0.5, y: 0.5 }, cushion)).toBe(false);
});

test("引く量の上限を超えても発射点と速度は伸びず、放物運動は発射点から連続する", () => {
  const pull = { x: -0.3, y: 0.4 };
  const edge = { x: -0.114, y: 0.152 };
  const start = launchPoint(pull),
    bounded = launchPoint(edge);
  expect(start.x).toBeCloseTo(bounded.x);
  expect(start.y).toBeCloseTo(bounded.y);
  expect(Math.hypot(start.x - origin.x, start.y - origin.y)).toBeCloseTo(0.19);
  const speed = velocity(pull),
    boundedSpeed = velocity(edge);
  expect(speed.x).toBeCloseTo(boundedSpeed.x);
  expect(speed.y).toBeCloseTo(boundedSpeed.y);
  expect(speed.x).toBeGreaterThan(0);
  expect(speed.y).toBeLessThan(0);
  expect(trajectory(speed, 0, start)).toEqual(start);
  const first = trajectory(speed, 1, start),
    second = trajectory(speed, 2, start);
  expect(first.x - start.x).toBeCloseTo(second.x - first.x);
  expect(second.y - 2 * first.y + start.y).toBeCloseTo(gravity);
  expect(
    landed(
      { x: 0.2, y: 0.5 },
      { x: 0.8, y: 0.7 },
      { x: 0.5, y: 0.6, width: 0.2 },
    ),
  ).toBe(true);
  expect(
    landed(
      { x: 0.5, y: 0.5 },
      { x: 0.9, y: 0.7 },
      { x: 0.5, y: 0.6, width: 0.2 },
    ),
  ).toBe(false);
});
