import { expect, test } from "bun:test";
import { supported } from "../src/games/stack/physics";

const block = (x: number, width = 100, height = 50) => ({ x, width, height });
test("中心が支えの上にあれば積める", () => {
  expect(supported([block(150), block(170)])).toBe(true);
  expect(supported([block(150), block(251)])).toBe(false);
});
test("上の塔全体の重心で倒れる", () => {
  expect(supported([block(150), block(190), block(230)])).toBe(false);
  expect(supported([block(150), block(150), block(150)])).toBe(true);
});
