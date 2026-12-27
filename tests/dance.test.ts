import { expect, test } from "bun:test";
import { Dance } from "../src/games/dance/model";
import { seededRandom } from "./helpers/random";

test("二動作のお手本から始まり、時間が経過しても入力を受け付ける", () => {
  const game = new Dance(() => 0);
  game.start(0);
  expect(game.sequence).toEqual(["left", "left"]);
  expect(game.hit("left", 100)).toBe("ignored");
  expect(game.cue(600)?.direction).toBe("left");
  expect(game.cue(1200)).toBeNull();
  game.tick(2300);
  game.tick(100000);
  expect(game.phase).toBe("input");
  expect(game.hit("left", 100001)).toBe("correct");
  expect(game.hit("left", 100002)).toBe("matched");
  expect(game.phase).toBe("success");
});
test("間違いや見直しでは同じお手本を維持する", () => {
  const game = new Dance(() => 0);
  game.start(0);
  game.tick(2300);
  const sequence = [...game.sequence];
  expect(game.hit("right", 2400)).toBe("wrong");
  expect(game.mistakes).toBe(1);
  expect(game.hit("right", 2500)).toBe("ignored");
  game.tick(3300);
  expect(game.reviews).toBe(0);
  expect(game.phase).toBe("watch");
  expect(game.sequence).toEqual(sequence);
  game.tick(5600);
  game.replay(5700);
  game.replay(5800);
  expect(game.mistakes).toBe(1);
  expect(game.reviews).toBe(1);
  expect(game.phase).toBe("watch");
  expect(game.sequence).toEqual(sequence);
  expect(game.entered).toBe(0);
  expect(game.round).toBe(1);
  game.start(6000);
  expect(game.mistakes).toBe(0);
  expect(game.reviews).toBe(0);
});
test("毎回新しい並びを生成し、2〜7動作の6段階で完了する", () => {
  for (const random of [() => 0, () => 0.9, seededRandom(42)]) {
    const game = new Dance(random);
    let now = 0;
    game.start(now);
    let previous: string[] = [];
    for (let round = 1; round <= 6; round++) {
      now += 600 + (round + 1) * game.beat;
      game.tick(now);
      expect(game.phase).toBe("input");
      expect(game.round).toBe(round);
      expect(game.sequence.length).toBe(round + 1);
      if (previous.length)
        expect(game.sequence.slice(0, previous.length)).not.toEqual(previous);
      previous = [...game.sequence];
      for (const direction of game.sequence) game.hit(direction, ++now);
      expect(game.phase).toBe("success");
      expect(game.hit("up", now)).toBe("ignored");
      now += 750;
      game.tick(now);
    }
    expect(game.phase).toBe("complete");
    game.start(now);
    expect(game.sequence.length).toBe(2);
    expect(game.round).toBe(1);
  }
});

test("異なる方向のお手本は順序どおりの入力だけを受け付ける", () => {
  let index = 0;
  const values = [0, 0.9];
  const game = new Dance(() => values[index++ % values.length]);
  game.start(0);
  expect(game.sequence).toEqual(["left", "up"]);
  game.tick(2300);
  expect(game.hit("left", 2400)).toBe("correct");
  expect(game.hit("left", 2500)).toBe("wrong");
  game.tick(3400);
  game.tick(5700);
  expect(game.hit("left", 5800)).toBe("correct");
  expect(game.hit("up", 5900)).toBe("matched");
});
