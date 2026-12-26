import { expect, test } from "bun:test";
import { characters } from "../src/shared/characters";
import { hideCharacters, variationBag } from "../src/shared/variations";
import { Hide } from "../src/games/hide/model";
import { generatedRooms, Moving, rooms } from "../src/games/move/model";
import { shapes, StackWorld } from "../src/games/stack/world";

test("variation bags exhaust all illustrations and never repeat at a boundary", () => {
  for (const random of [() => 0, () => 0.9, Math.random]) {
    const draw = variationBag(hideCharacters, random);
    const first = Array.from({ length: hideCharacters.length }, draw);
    expect(new Set(first).size).toBe(hideCharacters.length);
    expect(draw()).not.toBe(first.at(-1)!);
  }
});
test("every standalone character has an asset; no animation frames become characters", async () => {
  expect(new Set(characters.map((c) => c.image)).size).toBe(characters.length);
  for (const character of characters) {
    expect(
      await Bun.file(`src/assets/clawd/${character.image}.png`).exists(),
    ).toBe(true);
    expect(character.image).not.toMatch(/blink|flow-|fall-|inhale|stroke/);
  }
});
test("hide-and-seek changes characters each round but keeps the same one on retry", () => {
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
test("generated furniture fills each room and remains solvable", () => {
  for (const random of [() => 0, () => 0.9, Math.random]) {
    const furnished = generatedRooms(random);
    furnished.forEach((room, i) => {
      expect(room.pieces.reduce((sum, p) => sum + p.width * p.height, 0)).toBe(
        room.width * room.height,
      );
      expect(room.pieces.length).toBe(rooms[i].pieces.length);
      expect(new Moving(room).solve()).not.toBeNull();
    });
  }
});
test("all ten stack shapes have distinct images, valid crops and stable physics", async () => {
  expect(new Set(shapes.map((s) => s.image)).size).toBe(10);
  for (const shape of shapes) {
    expect(await Bun.file(`src/assets/clawd/${shape.image}.png`).exists()).toBe(
      true,
    );
    const [l, t, r, b] = shape.crop;
    expect(l).toBeGreaterThanOrEqual(0);
    expect(t).toBeGreaterThanOrEqual(0);
    expect(r).toBeLessThanOrEqual(160);
    expect(b).toBeLessThanOrEqual(160);
    expect(r).toBeGreaterThan(l);
    expect(b).toBeGreaterThan(t);
    const world = new StackWorld();
    world.drop(shape, 200, -200);
    for (let i = 0; i < 400; i++) world.step();
    expect(world.settled).toBe(true);
    expect(world.fallen).toBe(0);
    world.dispose();
  }
});
