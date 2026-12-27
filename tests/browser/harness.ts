import { expect, type Locator, type Page } from "@playwright/test";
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
      await expectReady(page);
      await expectFits(
        page,
        ".game-header a, .game-header button, .cycle-start",
      );
    },
    { params: { seed, clock: realTime ? "real" : "simulated" } },
  );
  return page;
}

function control(page: Page, target: string | Locator): Locator {
  if (typeof target !== "string") return target;
  const names: Record<string, string> = {
    ".cycle-start": "スタート",
    "#restart": "はじめから",
    ".cycle-actions button": "もう一度",
    "#retry": "やり直す",
    "#replay": "お手本をもう一度",
  };
  if (names[target])
    return page.getByRole("button", { name: names[target], exact: true });
  if (target === ".game-header a")
    return page.getByRole("link", { name: "ゲーム一覧へ", exact: true });
  return page.locator(target);
}

export async function press(
  page: Page,
  target: string | Locator,
  input: Input,
) {
  const locator = control(page, target);
  return test.step(`${input} ${locator}`, async () => {
    if (input === "touch") await locator.tap();
    else if (input === "mouse") await locator.click();
    else {
      await expect(locator).toBeVisible();
      for (let i = 0; i < 100; i++) {
        if (
          await locator.evaluate(
            (element) => element === document.activeElement,
          )
        ) {
          await expect(locator).toBeFocused();
          await page.keyboard.press("Enter");
          return;
        }
        await page.keyboard.press("Tab");
      }
      throw new Error(`Unreachable keyboard target: ${locator}`);
    }
  });
}

export async function expectReady(page: Page) {
  const dialog = page.getByRole("dialog", { name: "スタート", exact: true });
  await expect(dialog).toBeVisible();
  await expect(
    dialog.getByRole("button", { name: "スタート", exact: true }),
  ).toBeVisible();
  await expect(dialog.getByRole("button")).toHaveCount(1);
  await expect(
    page.getByRole("dialog", { name: "結果", exact: true }),
  ).toBeHidden();
  await expect(page.locator("#board")).toHaveJSProperty("inert", true);
  await expect(page.locator("#controls")).toHaveJSProperty("inert", true);
  await expect(page.locator("#status")).toBeHidden();
  await expect(page.locator("#controls")).toBeHidden();
  await expect(page.locator("body")).toHaveAttribute("data-cycle", "ready");
}

export async function start(page: Page, input: Input = "keyboard") {
  await expectReady(page);
  await press(page, ".cycle-start", input);
  await expect(page.getByRole("dialog")).toBeHidden();
  await expect(page.locator("#board")).toHaveJSProperty("inert", false);
  await expect(page.locator("#controls")).toHaveJSProperty("inert", false);
  if (await page.locator("#status").textContent()) {
    await expect(page.locator("#status")).toBeVisible();
    await expectFits(page, "#status");
  }
  await expectFits(
    page,
    "#board, #controls button, .rotation-zone, #board button, .copy-dancer, .find-clue, .launch-cushion, .stack-next-wrap",
  );
  await expect
    .poll(() =>
      page.evaluate(() => ({
        width: document.documentElement.scrollWidth,
        height: document.documentElement.scrollHeight,
      })),
    )
    .toEqual(page.viewportSize());
}
export async function restart(page: Page, input: Input = "keyboard") {
  await press(page, "#restart", input);
  await expectReady(page);
  await expectFits(page, ".cycle-start");
}
export async function expectImage(
  target: Page,
  selector: string,
  name: string | readonly string[],
) {
  const expected = await Promise.all(
    (typeof name === "string" ? [name] : name).map((file) =>
      readFile(projectPath(`src/assets/clawd/${file}.png`)),
    ),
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
      const actual = await response.body();
      return expected.some((bytes) => actual.equals(bytes));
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
  await expect(
    page.getByRole("dialog", { name: "結果", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "クリア", exact: true }),
  ).toBeVisible();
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
  await expect(page.getByRole("dialog")).toBeHidden();
  await expect(page.locator("#board")).toBeFocused();
  await playAgain();
  await activate(page, "#restart");
  await expect(page.locator(".cycle-start")).toBeFocused();
}
