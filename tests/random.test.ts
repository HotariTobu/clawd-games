import { expect, test } from "bun:test";
import { shuffled } from "../src/shared/random";

test("シャッフルは要素を並べ替え、元の配列を変えない", () => {
  const source = [1, 2, 3, 4];
  const result = shuffled(source, () => 0);
  expect(result).not.toEqual(source);
  expect(source).toEqual([1, 2, 3, 4]);
  expect([...result].sort((a, b) => a - b)).toEqual(source);
});
