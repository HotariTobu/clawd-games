import { expect, test } from "bun:test";
import { Hide } from "../src/games/hide/model";

test("かくれんぼは箱の入れ替え後も正解を保ち、間違えると同じ段階を再挑戦する", () => {
  const game = new Hide(() => 0.3);
  game.begin();
  const target = game.target;
  expect(game.guess(target)).toBe(false);
  expect(game.phase).toBe("peek");
  for (let i = 0; i < 10; i++) {
    const before = [...game.order];
    const [a, b] = game.swap();
    expect(a).not.toBe(b);
    expect(game.order[a]).toBe(before[b]);
    expect(game.order[b]).toBe(before[a]);
    expect(
      game.order.filter((value, index) => value !== before[index]).length,
    ).toBe(2);
  }
  expect([...game.order].sort((a, b) => a - b)).toEqual([0, 1, 2]);
  expect(game.target).toBe(target);
  game.phase = "guess";
  expect(game.guess((target + 1) % 3)).toBe(false);
  expect(game.mistakes).toBe(1);
  game.next();
  expect(game.round).toBe(1);
  for (let i = 1; i <= 6; i++) {
    game.phase = "guess";
    expect(game.guess(game.target)).toBe(true);
    game.next();
  }
  expect(String(game.phase)).toBe("complete");
});

test("かくれんぼは次の段階でキャラクターを変え、再挑戦では同じキャラクターを保つ", () => {
  const game = new Hide(() => 0);
  game.begin();
  const seen = new Set<string>();
  for (let i = 0; i < game.rounds; i++) {
    const image = game.image;
    seen.add(image);
    game.phase = "guess";
    game.guess((game.target + 1) % game.order.length);
    game.next();
    expect(game.image).toBe(image);
    game.phase = "guess";
    game.guess(game.target);
    game.next();
  }
  expect(seen.size).toBe(game.rounds);
});
