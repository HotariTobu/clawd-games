import { expect, type Page } from "@playwright/test";
import { test as baseTest } from "../fixtures";
import { expectFits } from "./layout";
import { readFile } from "node:fs/promises";
import { seededRandom } from "../helpers/random";
import type { GameId } from "../../src/shared/catalog";
import { projectPath } from "../../scripts/lib/paths";

type Input = "keyboard" | "mouse" | "touch";
export const test = baseTest.extend<{ browserErrors: void }>({
  browserErrors: [
    async ({ page, javaScriptEnabled }, use, testInfo) => {
      const errors: string[] = [];
      const cancellations: string[] = [];
      page.on("pageerror", (error) => errors.push(String(error)));
      page.on("response", (response) => {
        if (response.status() >= 400)
          errors.push(`${response.status()} ${response.url()}`);
      });
      page.on("requestfailed", (request) => {
        const message = `${request.failure()?.errorText} ${request.url()}`;
        // Replacing an animation frame cancels its in-flight image request.
        if (
          request.resourceType() === "image" &&
          request.failure()?.errorText === "net::ERR_ABORTED"
        )
          cancellations.push(message);
        else if (
          !javaScriptEnabled &&
          request.resourceType() === "script" &&
          request.failure()?.errorText === "csp"
        )
          cancellations.push(message);
        else errors.push(message);
      });
      try {
        await use();
        expect(errors, "Page errors and network failures").toEqual([]);
      } finally {
        if (testInfo.status !== testInfo.expectedStatus || errors.length)
          await testInfo.attach("browser-errors", {
            body: [...errors, ...cancellations].join("\n"),
            contentType: "text/plain",
          });
      }
    },
    { auto: true },
  ],
});

export async function gamePage(page: Page, slug: GameId, realTime = false) {
  const seed = slug === "find" ? 12345 : slug === "dance" ? 42 : 9876;
  await test.step(
    `開く ${slug}`,
    async () => {
      await page.addInitScript(
        `Math.random = (${seededRandom.toString()})(${seed})`,
      );
      if (!realTime) {
        await page.clock.install({ time: new Date(0) });
        await page.clock.pauseAt(new Date(1000));
      }
      await page.goto(
        `${process.env.CLAWD_TEST_ORIGIN}/clawd-games/games/${slug}/`,
      );
      await expect(page.locator("body")).toHaveAttribute("data-cycle", "ready");
      await expect(page.locator("#status")).toBeHidden();
      await expect(page.locator("#controls")).toBeHidden();
      await expectFits(
        page,
        ".game-header a, .game-header button, .cycle-start",
      );
    },
    { params: { seed, clock: realTime ? "real" : "simulated" } },
  );
  return page;
}

export async function press(target: Page, selector: string, input: Input) {
  return test.step(`${input} ${selector}`, async () => {
    if (input === "touch") await target.locator(selector).tap();
    else if (input === "mouse") await target.locator(selector).click();
    else {
      for (let i = 0; i < 100; i++) {
        if (
          await target
            .locator(selector)
            .evaluate((e) => e === document.activeElement)
        ) {
          await target.keyboard.press("Enter");
          return;
        }
        await target.keyboard.press("Tab");
      }
      throw new Error(`Unreachable keyboard target: ${selector}`);
    }
  });
}
export async function start(target: Page, input: Input = "keyboard") {
  await expect(target.locator("body")).toHaveAttribute("data-cycle", "ready");
  await expect(target.locator(".cycle-start")).toBeVisible();
  await expect(target.locator(".cycle-overlay > :visible")).toHaveCount(1);
  await expect(target.locator(".cycle-overlay > :visible")).toHaveClass(
    "cycle-start",
  );
  await press(target, ".cycle-start", input);
  await expect(target.locator("body")).toHaveAttribute("data-cycle", "playing");
  await expect(target.locator(".cycle-overlay")).toBeHidden();
  if (await target.locator("#status").textContent()) {
    await expect(target.locator("#status")).toBeVisible();
    await expectFits(target, "#status");
  }
  await expectFits(
    target,
    "#board, #controls button, .rotation-zone, #board button, .copy-dancer, .find-clue, .launch-cushion, .stack-next-wrap",
  );
  expect(
    await target.evaluate(() => ({
      width: document.documentElement.scrollWidth,
      height: document.documentElement.scrollHeight,
    })),
  ).toEqual(target.viewportSize());
}
export async function restart(target: Page, input: Input = "keyboard") {
  await press(target, "#restart", input);
  await expect(target.locator("body")).toHaveAttribute("data-cycle", "ready");
  await expectFits(target, ".cycle-start");
  await expect(target.locator("#board")).toHaveAttribute("inert", "");
  await expect(target.locator("#status")).toBeHidden();
  await expect(target.locator("#controls")).toBeHidden();
}
export async function expectImage(
  target: Page,
  selector: string,
  name: string,
) {
  const expected = Buffer.from(
    await readFile(projectPath(`src/assets/clawd/${name}.png`)),
  );
  await expect(target.locator(selector)).toBeVisible();
  await target
    .locator(selector)
    .evaluate((image: HTMLImageElement) => image.decode());
  await expect
    .poll(async () => {
      const source = await target.locator(selector).getAttribute("src");
      if (!source) return false;
      const response = await target.request.get(
        new URL(source, target.url()).href,
      );
      return (await response.body()).equals(expected);
    })
    .toBe(true);
}
export async function open(page: Page, slug: GameId) {
  await gamePage(page, slug);
  await expect(page.locator(".cycle-start")).toBeFocused();
  await start(page);
  await expect(page.locator("#board")).toBeFocused();
  return page;
}
export async function activate(page: Page, selector: string) {
  if (selector === "#restart") await restart(page);
  else await press(page, selector, "keyboard");
}
export async function nextStackShape(page: Page) {
  // Advance simulation frames until settling produces the next held shape.
  for (let elapsed = 0; elapsed < 30_000; elapsed += 250) {
    if (await page.locator(".stack-held").isVisible()) return;
    await page.clock.runFor(250);
  }
  await expect(page.locator(".stack-held")).toBeVisible();
}
export async function completed(page: Page, playAgain: () => Promise<void>) {
  await expect(page.locator("body")).toHaveAttribute("data-cycle", "result");
  await expect(
    page.getByRole("button", { name: "もう一度", exact: true }),
  ).toBeFocused();
  await expect(page.locator(".cycle-result h2")).toHaveText("クリア");
  await expectFits(
    page,
    ".cycle-result, .cycle-result h2, .cycle-result output, .cycle-actions a, .cycle-actions button",
  );
  await expect(page.locator(".cycle-actions a")).toHaveText("ゲーム一覧へ");
  await expect(page.locator(".cycle-result output")).not.toBeEmpty();
  await expect(page.locator("#status")).toBeHidden();
  await expect(page.locator("#controls")).toBeHidden();
  await press(page, ".cycle-actions button", "keyboard");
  await expect(page.locator("body")).toHaveAttribute("data-cycle", "playing");
  await expect(page.locator("#board")).toBeFocused();
  await playAgain();
  await activate(page, "#restart");
  await expect(page.locator(".cycle-start")).toBeFocused();
}
