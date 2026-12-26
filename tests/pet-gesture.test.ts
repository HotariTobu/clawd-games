import { expect, test } from "bun:test";
import { StrokeGesture } from "../src/games/pet/gesture";

test("一方向の移動や微小な震えをなでる往復と数えない", () => {
  const gesture = new StrokeGesture({ x: 0, y: 0 }, 0, 20);
  for (let i = 1; i <= 100; i++)
    expect(gesture.move({ x: i, y: 0 }, i * 20)).toBeUndefined();
  const jitter = new StrokeGesture({ x: 0, y: 0 }, 0, 20);
  for (let i = 1; i <= 100; i++)
    expect(jitter.move({ x: (i % 2) * 4, y: 0 }, i * 30)).toBeUndefined();
});
test("優しい往復と速いこすりを時間・距離で区別する", () => {
  for (const vertical of [false, true]) {
    const point = (distance: number) =>
      vertical ? { x: 0, y: distance } : { x: distance, y: 0 };
    const gentle = new StrokeGesture(point(0), 0, 20);
    expect(gentle.move(point(30), 250)).toBeUndefined();
    expect(gentle.move(point(0), 550)).toBe(true);
    expect(gentle.move(point(30), 800)).toBeUndefined();
    expect(gentle.move(point(0), 1100)).toBe(true);
    const rough = new StrokeGesture(point(0), 0, 20);
    rough.move(point(30), 20);
    expect(rough.move(point(0), 40)).toBe(false);
  }
});
