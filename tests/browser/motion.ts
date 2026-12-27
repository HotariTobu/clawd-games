import assert from "node:assert/strict";
import { projectPath } from "../../scripts/lib/paths";
import type { BrowserScenario } from "./harness";

export const motion: BrowserScenario = async (suite) => {
  const { open, start, restart, setViewport } = suite;
  setViewport({ width: 390, height: 844 });
  const page = await open("find");
  const assets = await page
    .locator(".find-resident img")
    .evaluateAll((es) => es.map((e) => e.getAttribute("src")));
  for (const name of [
    "clawd-guriguri",
    "clawd-palm-sized",
    "clawd-squished",
    "clawd-in-the-mirror-room",
  ]) {
    const excluded = Buffer.from(
      await Bun.file(projectPath(`src/assets/clawd/${name}.png`)).arrayBuffer(),
    );
    for (const source of assets) {
      const response = await page.request.get(
        new URL(source!, page.url()).href,
      );
      assert(!(await response.body()).equals(excluded));
    }
  }
  await page.evaluate(() => {
    let state = 12345;
    Math.random = () => {
      state = (state * 1664525 + 1013904223) >>> 0;
      return state / 2 ** 32;
    };
  });
  await restart(page, "mouse");
  await start(page, "mouse");
  await page.clock.runFor(50);
  const motions = await page
    .locator(".find-resident img")
    .evaluateAll((es) =>
      es
        .filter((e) => (e as HTMLElement).dataset.motion)
        .map((e) => getComputedStyle(e).animationName),
    );
  assert(motions.length > 0 && motions.every((name) => name !== "none"));
  await page.emulateMedia({ reducedMotion: "reduce" });
  assert(
    await page
      .locator(".find-resident img")
      .evaluateAll((es) =>
        es.every((e) => getComputedStyle(e).animationName === "none"),
      ),
  );
  await page.emulateMedia({ reducedMotion: "no-preference" });
};
