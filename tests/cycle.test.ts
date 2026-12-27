import { expect, test } from "bun:test";
import { GameCycle } from "../src/shared/cycle";

test("準備・開始・再プレイ・リセットで対応する処理と状態遷移を実行する", () => {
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

test("リセット・終了・再プレイ後は古いセッションや取消済みの処理を実行しない", async () => {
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
