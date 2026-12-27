import {
  test,
  activate,
  completed,
  expectImage,
  gamePage,
  open,
  restart,
  start,
} from "./harness";
import {
  velocity,
  launchPoint,
  trajectory,
  landed,
} from "../../src/games/launch/model";
import { seededRandom } from "../helpers/random";
import { expect } from "@playwright/test";
import assert from "node:assert/strict";

test("発射はつかんだ位置と引っ張った量を保ち、離すと飛行する", async ({
  page,
}) => {
  await open(page, "launch");
  await page.evaluate(`Math.random = (${seededRandom.toString()})(9876)`);
  await activate(page, "#restart");
  const preparedCushion = await page
    .locator(".launch-cushion")
    .getAttribute("style");
  await start(page);
  assert.equal(
    await page.locator(".launch-cushion").getAttribute("style"),
    preparedCushion,
  );
  await expect(page.locator(".launch-guide")).toBeHidden();
  const launchBox = (await page.locator(".launch-clawd").boundingBox())!;
  const grab = {
    x: launchBox.x + launchBox.width * 0.35,
    y: launchBox.y + launchBox.height * 0.6,
  };
  await page.mouse.move(grab.x, grab.y);
  await page.mouse.down();
  await expect(page.locator(".launch-guide")).toBeHidden();
  assert.deepEqual(
    await page.locator(".launch-clawd").boundingBox(),
    launchBox,
    "press must not snap the grabbed point",
  );
  await page.mouse.move(grab.x + 12, grab.y + 18);
  await expect(page.locator(".launch-guide")).toBeVisible();
  await expect
    .poll(
      async () => {
        const moved = await page.locator(".launch-clawd").boundingBox();
        return moved
          ? Math.max(
              Math.abs(moved.x - launchBox.x - 12),
              Math.abs(moved.y - launchBox.y - 18),
            )
          : Infinity;
      },
      { message: "Mouse drag must follow the pointer within 0.1px" },
    )
    .toBeLessThan(0.1);
  const release = await page.locator(".launch-clawd").evaluate((e) => ({
    x: parseFloat((e as HTMLElement).style.left) * 10,
    y: parseFloat((e as HTMLElement).style.top) * 10,
  }));
  const guideStart = (await page
    .locator(".launch-guide path")
    .getAttribute("d"))!.match(/^M([^,]+),([^L]+)/)!;
  assert(
    Math.abs(Number(guideStart[1]) - release.x) < 0.01 &&
      Math.abs(Number(guideStart[2]) - release.y) < 0.01,
  );
  await page.mouse.up();
  await expect(page.locator(".launch-guide")).toBeHidden();
  const released = await page.locator(".launch-clawd").evaluate((e) => ({
    x: parseFloat((e as HTMLElement).style.left) * 10,
    y: parseFloat((e as HTMLElement).style.top) * 10,
  }));
  assert.deepEqual(
    released,
    release,
    "release must not teleport back to the perch",
  );
  await expect(page.locator(".launch-clawd")).toBeDisabled();
  await expectImage(page, ".launch-clawd img", "clawd-gunyari");
  await page.clock.runFor(100);
  assert.notDeepEqual(
    await page.locator(".launch-clawd").evaluate((e) => ({
      x: parseFloat((e as HTMLElement).style.left) * 10,
      y: parseFloat((e as HTMLElement).style.top) * 10,
    })),
    release,
    "flight must advance after game time advances",
  );
  await activate(page, "#retry");

  const drags: number[][] = [];
  for (const fraction of [0.25, 0.75]) {
    const box = (await page.locator(".launch-clawd").boundingBox())!;
    const start = {
      x: box.x + box.width * fraction,
      y: box.y + box.height * 0.55,
    };
    await page.mouse.move(start.x, start.y);
    await page.mouse.down();
    await page.mouse.move(start.x - 20, start.y + 28);
    const points = (await page.locator(".launch-guide path").getAttribute("d"))!
      .slice(1)
      .split("L")
      .map((p) => p.split(",").map(Number));
    drags.push(
      points.flatMap(([x, y]) => [x - points[0][0], y - points[0][1]]),
    );
    await page.mouse.up();
    await activate(page, "#retry");
  }
  assert.deepEqual(
    drags[0],
    drags[1],
    "equal pointer deltas must give equal pulls regardless of press location",
  );
  await page.keyboard.press("Tab");
  await page.keyboard.press("ArrowLeft");
  const aimedBox = (await page.locator(".launch-clawd").boundingBox())!;
  await page.mouse.move(
    aimedBox.x + aimedBox.width / 2,
    aimedBox.y + aimedBox.height / 2,
  );
  await page.mouse.down();
  await expect(page.locator(".launch-guide")).toBeHidden();
  await page.mouse.move(
    aimedBox.x + aimedBox.width / 2 + 12,
    aimedBox.y + aimedBox.height / 2,
  );
  const newPath = (await page.locator(".launch-guide path").getAttribute("d"))!
    .slice(1)
    .split("L")
    .map((p) => p.split(",").map(Number));
  assert(
    newPath[1][0] < newPath[0][0],
    "rightward pull after an existing left aim must launch left, using only the new press delta",
  );
  await page.mouse.up();
  await activate(page, "#retry");
});

test(
  "発射は全クッションに着地して完了し、再開するとコースを変える",
  { tag: "@layout" },
  async ({ page }) => {
    await open(page, "launch");
    await page.evaluate(`Math.random = (${seededRandom.toString()})(9876)`);
    await restart(page);
    await start(page);
    const defaultGuide = await page
      .locator(".launch-guide path")
      .getAttribute("d");
    const cushionGeometry = () =>
      page.locator(".launch-cushion").evaluate((e) => {
        const style = (e as HTMLElement).style;
        const width = parseFloat(style.width) / 100;
        return [
          parseFloat(style.left) / 100 + width / 2,
          parseFloat(style.top) / 100,
          width,
        ];
      });
    const firstCushion = await cushionGeometry();
    await activate(page, "#retry");
    assert.deepEqual(await cushionGeometry(), firstCushion);
    await page.locator(".launch-clawd").focus();
    await expect(page.locator(".launch-clawd")).toBeFocused();
    for (let i = 0; i < 15; i++) await page.keyboard.press("ArrowRight");
    for (let i = 0; i < 15; i++) await page.keyboard.press("ArrowDown");
    await page.keyboard.press("Space");
    await expect(page.locator(".launch-clawd")).toBeDisabled();
    await expectImage(page, ".launch-clawd img", "clawd-gunyari");
    await expect(page.locator("#status")).toHaveText(
      "1 / 5 · 飛ばした回数：1回",
    );
    await page.clock.runFor(3500);
    await expect(page.locator(".launch-clawd")).toBeEnabled();
    await expectImage(page, ".launch-clawd img", "clawd");
    assert.deepEqual(
      await cushionGeometry(),
      firstCushion,
      "miss must keep the same cushion",
    );
    const cushionRounds: number[][] = [];
    for (let round = 0; round < 5; round++) {
      await test.step(`クッション ${round + 1} / 5`, async () => {
        cushionRounds.push(await cushionGeometry());
        const [cx, cy, cw] = await cushionGeometry();
        await expectImage(page, ".launch-clawd img", "clawd");
        assert.equal(
          await page.locator(".launch-guide path").getAttribute("d"),
          defaultGuide,
        );
        let found: [number, number] | undefined;
        for (let dx = -15; dx <= 15 && !found; dx++)
          for (let dy = -15; dy <= 15; dy++) {
            const pull = { x: dx * 0.012, y: dy * 0.012 };
            if (pull.x > 0 || pull.y < 0) continue;
            const speed = velocity(pull),
              start = launchPoint(pull);
            let previous = start;
            for (let frame = 1; frame <= 180; frame++) {
              const current = trajectory(speed, frame / 60, start);
              // Choose the central half of the cushion, not a marginal edge hit.
              if (landed(previous, current, { x: cx, y: cy, width: cw / 2 })) {
                found = [dx, dy];
                break;
              }
              previous = current;
            }
            if (found) break;
          }
        assert(found);
        for (let i = 0; i < 100; i++) {
          if (
            await page
              .locator(".launch-clawd")
              .evaluate((e) => e === document.activeElement)
          )
            break;
          await page.keyboard.press("Tab");
        }
        for (let i = 0; i < Math.abs(found[0]); i++)
          await page.keyboard.press(found[0] > 0 ? "ArrowRight" : "ArrowLeft");
        for (let i = 0; i < Math.abs(found[1]); i++)
          await page.keyboard.press(found[1] > 0 ? "ArrowUp" : "ArrowDown");
        await expect(page.locator(".launch-clawd")).toBeFocused();
        await page.keyboard.press("Space");
        await expect(page.locator(".launch-clawd")).toBeDisabled();
        await expectImage(page, ".launch-clawd img", "clawd-gunyari");
        await expect(page.locator("#board")).toBeFocused();
        let previousFeet: number | undefined;
        for (let frame = 0; frame < 180; frame++) {
          await page.clock.runFor(1000 / 60);
          const position = await page
            .locator(".launch-clawd")
            .evaluate((friend) => {
              const rect = friend.getBoundingClientRect();
              const cushion = document
                .querySelector(".launch-cushion")!
                .getBoundingClientRect();
              return {
                feet: rect.y + rect.height * 0.9,
                top: cushion.y,
                within:
                  rect.x + rect.width / 2 > cushion.x &&
                  rect.x + rect.width / 2 < cushion.right,
              };
            });
          // A passing frame near the cushion is not a landing: the feet must stop on it.
          if (
            position.within &&
            Math.abs(position.feet - position.top) < 0.05 &&
            previousFeet === position.feet
          )
            break;
          previousFeet = position.feet;
        }

        await expectImage(page, ".launch-clawd img", "clawd-love");
        const friend = (await page.locator(".launch-clawd").boundingBox())!;
        const cushion = (await page.locator(".launch-cushion").boundingBox())!;
        expect(friend.x + friend.width / 2).toBeGreaterThan(cushion.x);
        expect(friend.x + friend.width / 2).toBeLessThan(
          cushion.x + cushion.width,
        );
        // The sprite's feet anchor is 90% down its button (translateY(-90%)).
        expect(friend.y + friend.height * 0.9).toBeCloseTo(cushion.y, 0);
        await page.clock.runFor(1000);
      });
    }
    assert(new Set(cushionRounds.map((c) => JSON.stringify(c))).size > 1);
    await expect(page.locator(".cycle-result output")).toHaveText(
      "飛ばした回数：6回",
    );
    await completed(page, async () => {
      await activate(page, ".launch-clawd");
      await expect(page.locator("#status")).toHaveText(
        "1 / 5 · 飛ばした回数：1回",
      );
      await expectImage(page, ".launch-clawd img", "clawd-gunyari");
    });
    assert.notDeepEqual(
      await cushionGeometry(),
      firstCushion,
      "new game must deal a new course",
    );
    assert.equal(
      await page.locator(".launch-guide path").getAttribute("d"),
      defaultGuide,
    );
  },
);

test("発射はリセット後に前回の狙いを引き継がない", async ({ page }) => {
  await open(page, "launch");
  const defaultGuide = await page
    .locator(".launch-guide path")
    .getAttribute("d");
  await page.keyboard.press("Tab");
  await page.keyboard.press("ArrowLeft");
  assert.notEqual(
    await page.locator(".launch-guide path").getAttribute("d"),
    defaultGuide,
  );
  await activate(page, "#restart");
  assert.equal(
    await page.locator(".launch-guide path").getAttribute("d"),
    defaultGuide,
  );
  await start(page);
  assert.equal(
    await page.locator(".launch-guide path").getAttribute("d"),
    defaultGuide,
  );
});

test(
  "タッチで引っ張って離すと発射する",
  { tag: "@touch" },
  async ({ page }) => {
    const mobile = await gamePage(page, "launch", true);
    await start(mobile, "touch");
    await expectImage(mobile, ".launch-clawd img", "clawd");
    const rect = (await mobile.locator(".launch-clawd").boundingBox())!,
      field = (await mobile.locator(".launch-field").boundingBox())!;
    const x = rect.x + rect.width / 2,
      y = rect.y + rect.height / 2;
    const cdp = await mobile.context().newCDPSession(mobile);
    await cdp.send("Input.dispatchTouchEvent", {
      type: "touchStart",
      touchPoints: [{ x, y }],
    });
    await expectImage(mobile, ".launch-clawd img", "clawd-pinch");
    await cdp.send("Input.dispatchTouchEvent", {
      type: "touchMove",
      touchPoints: [{ x: x - field.width * 0.1, y: y + field.height * 0.13 }],
    });
    await expect
      .poll(
        async () => {
          const dragged = await mobile.locator(".launch-clawd").boundingBox();
          return dragged
            ? Math.max(
                Math.abs(dragged.x - rect.x + field.width * 0.1),
                Math.abs(dragged.y - rect.y - field.height * 0.13),
              )
            : Infinity;
        },
        { message: "Touch drag must follow the pointer within 0.1px" },
      )
      .toBeLessThan(0.1);

    await cdp.send("Input.dispatchTouchEvent", {
      type: "touchEnd",
      touchPoints: [],
    });
    await expectImage(mobile, ".launch-clawd img", "clawd-gunyari");
    await cdp.detach();
  },
);
