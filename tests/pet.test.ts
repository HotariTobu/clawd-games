import { expect, test } from "bun:test";
import { Clawd } from "../src/games/pet/clawd";

test("遊びに誘ってから、そっとしておくと眠る", () => {
  const clawd = new Clawd();
  expect(clawd.tick(6000)).toBe("dance");
  expect(clawd.activity).toBe("invite");
  expect(clawd.tick(15000)).toBe("drowsy");
  expect(clawd.tick(25000)).toBe("sleep");
});
test("優しくなで続けると気づく・緩む・なでられる・喜ぶの順に変化する", () => {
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
