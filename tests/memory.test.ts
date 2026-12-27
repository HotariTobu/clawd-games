import { expect, test } from "bun:test";
import { Memory } from "../src/games/memory/model";
import { MemorySession } from "../src/games/memory/session";

test("同じカードの再選択と3枚目の選択を拒否する", () => {
  const memory = new Memory(["cat", "rabbit", "cat", "rabbit"]);
  expect(memory.flip(0)).toBe("first");
  expect(memory.flip(0)).toBe("ignored");
  expect(memory.flip(1)).toBe("miss");
  expect(memory.flip(2)).toBe("ignored");
  expect(memory.turns).toBe(1);
  memory.close();
  expect(memory.flip(0)).toBe("first");
  expect(memory.flip(2)).toBe("match");
  expect(memory.flip(0)).toBe("ignored");
  expect(memory.matched.size).toBe(2);
  memory.flip(1);
  memory.flip(3);
  expect(memory.complete).toBe(true);
});

test("神経衰弱は3・4・6組の順に進み、全段階の手数を合計する", () => {
  const session = new MemorySession(() => 0);
  expect(session.next()).toBe(false);
  for (const [round, count] of [3, 4, 6].entries()) {
    expect(session.round).toBe(round);
    expect(session.game.cards.length).toBe(count * 2);
    // Include a miss so the accumulated result cannot pass by counting pairs.
    session.game.flip(0);
    session.game.flip(
      session.game.cards.findIndex((name) => name !== session.game.cards[0]),
    );
    session.game.close();
    for (const name of new Set(session.game.cards)) {
      const pair = session.game.cards.flatMap((card, i) =>
        card === name ? [i] : [],
      );
      expect(pair.length).toBe(2);
      session.game.flip(pair[0]);
      session.game.flip(pair[1]);
    }
    expect(session.complete).toBe(round === 2);
    expect(session.next()).toBe(round < 2);
  }
  expect(session.totalTurns).toBe(16);
  expect(session.next()).toBe(false);
  expect(session.totalTurns).toBe(16);
});
