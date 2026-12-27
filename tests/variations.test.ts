import { expect, test } from "bun:test";
import { hideCharacters, variationBag } from "../src/shared/variations";
import { shuffled } from "../src/shared/random";
import { seededRandom } from "./helpers/random";

test("候補を一巡するまで全画像を選び、一巡の境界でも同じ画像を連続させない", () => {
  for (const random of [() => 0, () => 0.9, seededRandom(42)]) {
    const draw = variationBag(hideCharacters, random);
    const first = Array.from({ length: hideCharacters.length }, draw);
    expect(new Set(first).size).toBe(hideCharacters.length);
    expect(draw()).not.toBe(first.at(-1)!);
  }
});

test("シャッフルは元の配列と要素数を保つ", () => {
  const source = [1, 2, 3, 4];
  const result = shuffled(source, () => 0);
  expect(source).toEqual([1, 2, 3, 4]);
  expect([...result].sort((a, b) => a - b)).toEqual(source);
});
