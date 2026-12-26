import { describe, expect, test } from "bun:test";
import { Clawd } from "../src/games/pet/clawd";
import { Memory } from "../src/games/memory/model";
import { supported } from "../src/games/stack/physics";
import { Dance } from "../src/games/dance/model";
import { animations } from "../src/shared/animations";
import { games } from "../src/shared/catalog";
import { shuffled } from "../src/shared/ui";
import { resolve } from "node:path";

describe("触れ合い", () => {
  test("遊びに誘ってから、そっとしておくと眠る", () => {
    const clawd = new Clawd();
    expect(clawd.tick(6000)).toBe("dance");
    expect(clawd.activity).toBe("invite");
    expect(clawd.tick(15000)).toBe("drowsy");
    expect(clawd.tick(25000)).toBe("sleep");
  });
  test("優しい往復で気づく、緩む、なでられる、喜ぶへ進む", () => {
    const clawd = new Clawd();
    for (const [i, mood] of (
      ["notice", "relax", "pet", "pet", "pet", "content"] as const
    ).entries()) {
      clawd.stroke(100 + i * 600);
      expect(clawd.tick(100 + i * 600)).toBe(mood);
    }
    expect(clawd.trust).toBe(3);
    expect(clawd.tick(4500)).toBe("relax");
    expect(clawd.tick(6100)).toBe("idle");
  });
  test("荒い往復で泣いても、数回なでただけでは喜ばない", () => {
    const clawd = new Clawd();
    clawd.stroke(0, false);
    clawd.stroke(400, false);
    clawd.stroke(800, false);
    expect(clawd.tick(900)).toBe("cry");
    for (let i = 0; i < 6; i++) {
      clawd.stroke(1200 + i * 600);
      expect(clawd.mood).not.toBe("content");
      expect(clawd.trust).toBe(0);
    }
    expect(clawd.agitation).toBe(0);
    expect(clawd.mood).toBe("relax");
    clawd.stroke(4800);
    expect(clawd.mood).not.toBe("content");
  });
  test("つまんだままでは眠らず、包み直しても気持ちはすぐ反転しない", () => {
    const clawd = new Clawd();
    clawd.lift(0);
    expect(clawd.tick(60000)).toBe("pinch");
    clawd.release(60001);
    expect(clawd.tick(60001)).toBe("cry");
    clawd.cradle(61000);
    expect(clawd.tick(62000)).toBe("cradle");
    clawd.release(62500);
    expect(clawd.tick(62500)).toBe("notice");
    expect(clawd.agitation).toBe(2);
  });
  test("短いつまみと短い包みではごほうびにならない", () => {
    const clawd = new Clawd();
    clawd.lift(0);
    clawd.release(1000);
    expect(clawd.tick(1000)).toBe("idle");
    clawd.cradle(2000);
    clawd.release(2200);
    expect(clawd.trust).toBe(0);
  });
  test("眠いときは一度なでても起きず、繰り返すと起きる", () => {
    const clawd = new Clawd();
    clawd.tick(25000);
    clawd.stroke(26000);
    expect(clawd.tick(26000)).toBe("sleep");
    clawd.stroke(26400);
    clawd.stroke(26800);
    expect(clawd.tick(26800)).toBe("notice");
  });
  test("誘いをタップすると遊び、なでる場合は落ち着く", () => {
    const clawd = new Clawd();
    clawd.tick(6000);
    for (const time of [6100, 6500, 6900]) {
      clawd.tap(time);
      expect(clawd.tick(time)).toBe("dance");
      expect(clawd.activity).toBe("play");
    }
    clawd.tap(7300);
    expect(clawd.tick(7300)).toBe("content");
    expect(clawd.activity).toBe("rest");
  });
  test("キャンセルは泣かせず、再び触れる", () => {
    const clawd = new Clawd();
    clawd.lift(0);
    clawd.cancel(6000);
    expect(clawd.tick(6000)).toBe("idle");
    clawd.stroke(6400);
    expect(clawd.tick(6400)).toBe("notice");
  });
  test("ホバーは好感度を上げず、眠りも妨げない", () => {
    const clawd = new Clawd();
    clawd.notice(100);
    expect(clawd.mood).toBe("notice");
    expect(clawd.trust).toBe(0);
    expect(clawd.lastInteraction).toBe(0);
    clawd.tick(25000);
    clawd.notice(25100);
    expect(clawd.mood).toBe("sleep");
  });
  test("間を空けたら一度で甘えず、なでることを遊びと混同しない", () => {
    const clawd = new Clawd();
    for (let i = 0; i < 6; i++) clawd.stroke(i * 600);
    clawd.stroke(8000);
    expect(clawd.mood).toBe("notice");
    clawd.tick(17000);
    expect(clawd.activity).toBe("invite");
    clawd.stroke(17100);
    expect(clawd.activity).toBe("rest");
    expect(clawd.mood).toBe("notice");
  });
});
describe("神経衰弱", () => {
  test("同じカードの再選択と3枚目を拒否", () => {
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
});
describe("積み", () => {
  const block = (x: number, width = 100, height = 50) => ({ x, width, height });
  test("中心が支えの上にあれば積める", () => {
    expect(supported([block(150), block(170)])).toBe(true);
    expect(supported([block(150), block(251)])).toBe(false);
  });
  test("上の塔全体の重心で倒れる", () => {
    expect(supported([block(150), block(190), block(230)])).toBe(false);
    expect(supported([block(150), block(150), block(150)])).toBe(true);
  });
});
describe("まねっこダンス", () => {
  test("二動作のお手本から始まり、入力に制限時間はない", () => {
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
    game.tick(3300);
    expect(game.phase).toBe("watch");
    expect(game.sequence).toEqual(sequence);
    game.tick(5600);
    game.replay(5700);
    expect(game.phase).toBe("watch");
    expect(game.sequence).toEqual(sequence);
    expect(game.entered).toBe(0);
    expect(game.round).toBe(1);
  });
  test("毎回新しい並びになり、2〜7動作の6段階で完了", () => {
    for (const random of [() => 0, () => 0.9, Math.random]) {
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
});
describe("素材とページ", () => {
  test("すべてのアニメーション素材が存在する", async () => {
    for (const frames of Object.values(animations)) {
      for (const [file, duration] of frames) {
        expect(
          await Bun.file(
            resolve(import.meta.dir, `../src/assets/clawd/${file}.png`),
          ).exists(),
        ).toBe(true);
        expect(duration).toBeGreaterThan(0);
      }
    }
  });
  test("8ゲームすべてにHTMLと実装がある", async () => {
    for (const game of games) {
      expect(
        await Bun.file(
          resolve(import.meta.dir, `../src/games/${game.id}/index.html`),
        ).exists(),
      ).toBe(true);
      expect(
        await Bun.file(
          resolve(import.meta.dir, `../src/games/${game.id}/main.ts`),
        ).exists(),
      ).toBe(true);
    }
  });
  test("シャッフルは元の配列と要素数を保つ", () => {
    const source = [1, 2, 3, 4];
    const result = shuffled(source, () => 0);
    expect(source).toEqual([1, 2, 3, 4]);
    expect([...result].sort((a, b) => a - b)).toEqual(source);
  });
});
