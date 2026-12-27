import { expect, test } from "bun:test";
import { variationBag } from "../src/shared/variations";
import { seededRandom } from "./helpers/random";

test("候補を一巡するまで全画像を選び、一巡の境界でも同じ画像を連続させない", () => {
  for (const random of [() => 0, () => 0.9, seededRandom(42)]) {
    const candidates = ["a", "b", "c"];
    const draw = variationBag(candidates, random);
    const first = Array.from({ length: candidates.length }, draw);
    expect([...first].sort()).toEqual(candidates);
    expect(draw()).not.toBe(first.at(-1)!);
  }
});

test("候補が1つなら同じ値を返し、空の候補は拒否する", () => {
  const draw = variationBag(["only"]);
  expect([draw(), draw()]).toEqual(["only", "only"]);
  expect(() => variationBag([])).toThrow();
});
