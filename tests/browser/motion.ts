import { seededRandom } from "../helpers/random";
import assert from "node:assert/strict";
import type { BrowserScenario } from "./harness";

export const motion: BrowserScenario = async (suite) => {
  const { open, start, restart, setViewport } = suite;
  setViewport({ width: 390, height: 844 });
  const page = await open("find");
  await page.evaluate(`Math.random = (${seededRandom.toString()})(12345)`);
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
  await page.clock.runFor(50);
  const snapshot = () =>
    page.locator(".find-resident:visible").evaluateAll((elements) =>
      elements.map((element) => {
        const image = element.querySelector("img")!;
        return {
          left: (element as HTMLElement).style.left,
          top: (element as HTMLElement).style.top,
          src: image.getAttribute("src"),
          animation: getComputedStyle(image).animationName,
        };
      }),
    );
  const reduced = await snapshot();
  assert.equal(reduced.length, 12);
  assert(reduced.every((resident) => resident.animation === "none"));
  await page.clock.runFor(5000);
  assert.deepEqual(
    await snapshot(),
    reduced,
    "Reduced motion must stop walking and frame animation as well as CSS motion",
  );
  await page.emulateMedia({ reducedMotion: "no-preference" });
};
