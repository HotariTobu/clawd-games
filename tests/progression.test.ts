import { expect, test } from "bun:test";
import { MemorySession, pairCounts } from "../src/games/memory/session";
import { generatedRooms, Moving } from "../src/games/move/model";
import { characters } from "../src/shared/characters";
import { icon } from "../src/shared/icons";

test("memory advances through 3, 4 and 6 pairs and totals turns", () => {
  const session = new MemorySession(() => 0);
  expect(session.next()).toBe(false);
  for (const [round, count] of pairCounts.entries()) {
    expect(session.round).toBe(round);
    expect(session.game.cards.length).toBe(count * 2);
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
  expect(session.totalTurns).toBe(13);
});

test("random room generation varies geometry and guarantees solutions for many seeds", () => {
  const signatures = new Set<string>();
  for (let seed = 1; seed <= 120; seed++) {
    let state = seed;
    const random = () => {
      state = (state * 1664525 + 1013904223) >>> 0;
      return state / 2 ** 32;
    };
    const rooms = generatedRooms(random);
    signatures.add(
      JSON.stringify(
        rooms.map((r) => r.pieces.map((p) => [p.width, p.height])),
      ),
    );
    rooms.forEach((room) => {
      const game = new Moving(room, random),
        solution = game.solve();
      expect(solution).not.toBeNull();
      solution!.forEach((p, i) => {
        game.rotations[i] = p.rotated;
        expect(game.place(i, p.x, p.y)).toBe(true);
      });
      expect(game.complete).toBe(true);
    });
  }
  expect(signatures.size).toBeGreaterThan(100);
});

test("every character has a defined motion, and UI icons are actual SVG files", async () => {
  for (const character of characters)
    expect(character.motion.length).toBeGreaterThan(0);
  for (const name of [
    "list",
    "replay",
    "play",
    "left",
    "right",
    "up",
    "rotate",
  ] as const) {
    expect(icon(name)).not.toContain("<svg");
    expect(await Bun.file(`src/assets/icons/${name}.svg`).text()).toContain(
      'xmlns="http://www.w3.org/2000/svg"',
    );
  }
});

test("hands and restrained poses are not independent hiders or walkers", async () => {
  const { hideCharacters } = await import("../src/shared/variations");
  for (const name of [
    "clawd-chained",
    "clawd-limited",
    "clawd-guriguri",
    "clawd-palm-sized",
    "clawd-squished",
    "clawd-in-the-mirror-room",
  ]) {
    expect(hideCharacters).not.toContain(name);
    expect(characters.find((c) => c.image === name)!.walk).toBe(false);
  }
});

test("meadow excludes scene-bound mirror and hand illustrations", () => {
  const meadow = characters
    .filter((character) => character.meadow)
    .map((character) => character.image);
  for (const name of [
    "clawd-guriguri",
    "clawd-palm-sized",
    "clawd-squished",
    "clawd-in-the-mirror-room",
  ])
    expect(meadow).not.toContain(name);
  expect(meadow.length).toBeGreaterThanOrEqual(10);
});
