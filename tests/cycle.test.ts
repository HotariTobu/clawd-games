import { expect, test } from "bun:test";
import { GameCycle } from "../src/shared/cycle";

test("preparing, starting, replaying and restarting have distinct responsibilities", () => {
  let resets = 0,
    starts = 0,
    stops = 0;
  const changes: string[] = [];
  const cycle = new GameCycle(
    {
      reset: () => {
        resets++;
      },
      start: () => {
        starts++;
      },
      stop: () => {
        stops++;
      },
    },
    (phase, result) => changes.push(`${phase}:${result?.detail ?? ""}`),
  );
  cycle.restart();
  expect([resets, starts, stops]).toEqual([1, 0, 1]);
  cycle.begin();
  cycle.begin();
  expect([resets, starts, stops]).toEqual([1, 1, 1]);
  cycle.finish({ title: "クリア", detail: "10 / 10" });
  cycle.finish({ title: "クリア", detail: "duplicate" });
  expect(cycle.phase).toBe("result");
  cycle.begin();
  expect(cycle.phase).toBe("result");
  cycle.replay();
  expect([resets, starts, stops]).toEqual([2, 2, 3]);
  expect(cycle.phase).toBe("playing");
  cycle.restart();
  expect([resets, starts, stops]).toEqual([3, 2, 4]);
  expect(changes).toEqual([
    "ready:",
    "playing:",
    "result:10 / 10",
    "ready:",
    "playing:",
    "ready:",
  ]);
});

test("old session callbacks never run after restart, replay or finish", async () => {
  const cycle = new GameCycle({ reset() {} }, () => {});
  const called: string[] = [];
  cycle.after(0, () => called.push("ready"));
  cycle.begin();
  cycle.after(0, () => called.push("old"));
  cycle.restart();
  cycle.begin();
  cycle.after(0, () => called.push("finished"));
  cycle.finish({ title: "クリア", detail: "done" });
  cycle.replay();
  const cancel = cycle.after(0, () => called.push("cancelled"));
  cancel();
  cancel();
  await new Promise<void>((resolve) =>
    cycle.after(5, () => {
      called.push("current");
      resolve();
    }),
  );
  expect(called).toEqual(["current"]);
});
