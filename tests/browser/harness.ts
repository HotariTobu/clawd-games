import {
  test as baseTest,
  expect,
  type BrowserContextOptions,
  type BrowserContext,
  type Page,
} from "@playwright/test";
import { expectFits } from "./layout";
import { readFile } from "node:fs/promises";
import { seededRandom } from "../helpers/random";
import { environment } from "../helpers/diagnostics";
import type { GameId } from "../../src/shared/catalog";
import { projectPath } from "../../scripts/lib/paths";

type Input = "keyboard" | "mouse" | "touch";
export type BrowserSuite = {
  step(name: string): void;
  context(options?: BrowserContextOptions): Promise<BrowserContext>;
  pageSuffix: string;
  base: string;
  gamePage(slug: GameId, touch?: boolean): Promise<Page>;
  open(slug: GameId): Promise<Page>;
  activate(page: Page, selector: string): Promise<void>;
  completed(page: Page, slug: GameId): Promise<void>;
  nextStackShape(page: Page): Promise<void>;
  expectImage(target: Page, selector: string, name: string): Promise<void>;
  start(target: Page, input?: Input): Promise<void>;
  restart(target: Page, input?: Input): Promise<void>;
};
export type BrowserScenario = (suite: BrowserSuite) => Promise<void>;

export const test = baseTest.extend<{ suite: BrowserSuite }>({
  suite: async ({ browser, baseURL }, use, testInfo) => {
    const errors: string[] = [];
    const contexts: BrowserContext[] = [];
    const step = (name: string) => {
      testInfo.annotations.push({ type: "stage", description: name });
    };
    async function context(options: BrowserContextOptions = {}) {
      const context = await browser.newContext({ viewport, ...options });
      contexts.push(context);
      context.on("page", (page) => {
        page.on("pageerror", (error) =>
          errors.push(`${page.url()}: ${String(error)}`),
        );
        page.on("response", (response) => {
          if (response.status() >= 400)
            errors.push(`${response.status()} ${response.url()}`);
        });
      });
      return context;
    }
    const viewport = testInfo.project.use.viewport!;
    async function gamePage(slug: GameId, touch = false) {
      step(
        `open ${slug}; viewport=${JSON.stringify(touch ? { width: 390, height: 844 } : viewport)}; clock=${touch ? "real" : "frozen"}`,
      );
      const gameContext = await context({
        viewport: touch ? { width: 390, height: 844 } : viewport,
        hasTouch: touch,
        isMobile: touch,
      });
      if (slug === "find")
        await gameContext.addInitScript(
          `Math.random = (${seededRandom.toString()})(12345)`,
        );
      else if (!touch)
        await gameContext.addInitScript(() => {
          Math.random = () => 0;
        });
      const target = await gameContext.newPage();
      if (!touch) {
        // Freeze before navigation: only explicit runFor calls advance game time.
        await target.clock.install({ time: new Date(0) });
        await target.clock.pauseAt(new Date(1000));
      }
      await target.goto(`${base}/games/${slug}${pageSuffix}`, {
        waitUntil: "networkidle",
      });
      await expect(target.locator("body")).toHaveAttribute(
        "data-cycle",
        "ready",
      );
      await expect(target.locator("#status")).toBeHidden();
      await expect(target.locator("#controls")).toBeHidden();
      await expectFits(
        target,
        ".game-header a, .game-header button, .cycle-start",
      );
      return target;
    }
    async function press(target: Page, selector: string, input: Input) {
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
    async function start(target: Page, input: Input = "keyboard") {
      await expect(target.locator("body")).toHaveAttribute(
        "data-cycle",
        "ready",
      );
      await expect(target.locator(".cycle-start")).toBeVisible();
      await expect(target.locator(".cycle-overlay > :visible")).toHaveCount(1);
      await expect(target.locator(".cycle-overlay > :visible")).toHaveClass(
        "cycle-start",
      );
      await press(target, ".cycle-start", input);
      await expect(target.locator("body")).toHaveAttribute(
        "data-cycle",
        "playing",
      );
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
    async function restart(target: Page, input: Input = "keyboard") {
      await press(target, "#restart", input);
      await expect(target.locator("body")).toHaveAttribute(
        "data-cycle",
        "ready",
      );
      await expectFits(target, ".cycle-start");
      await expect(target.locator("#board")).toHaveAttribute("inert", "");
      await expect(target.locator("#status")).toBeHidden();
      await expect(target.locator("#controls")).toBeHidden();
    }
    const pageSuffix = testInfo.project.metadata.pageSuffix ?? "";
    const base = (
      baseURL ??
      process.env.BASE_URL ??
      "http://localhost:3000"
    ).replace(/\/$/, "");
    async function expectImage(target: Page, selector: string, name: string) {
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
    async function open(slug: GameId) {
      const page = await gamePage(slug);
      await expect(page.locator(".cycle-start")).toBeFocused();
      await start(page);
      await expect(page.locator("#board")).toBeFocused();
      return page;
    }
    async function activate(page: Page, selector: string) {
      if (selector === "#restart") await restart(page);
      else await press(page, selector, "keyboard");
    }
    async function nextStackShape(page: Page) {
      // Advance simulation frames until settling produces the next held shape.
      for (let elapsed = 0; elapsed < 30_000; elapsed += 250) {
        if (await page.locator(".stack-held").isVisible()) return;
        await page.clock.runFor(250);
      }
      await expect(page.locator(".stack-held")).toBeVisible();
    }
    async function completed(page: Page, slug: GameId) {
      step(`${slug}: result, replay and reset`);
      await expect(page.locator("body")).toHaveAttribute(
        "data-cycle",
        "result",
      );
      await expect(
        page.getByRole("button", { name: "もう一度", exact: true }),
      ).toBeFocused();
      await expect(page.locator(".cycle-result h2")).toHaveText(
        slug === "stack" ? "おしまい" : "クリア",
      );
      await expectFits(
        page,
        ".cycle-result, .cycle-result h2, .cycle-result output, .cycle-actions a, .cycle-actions button",
      );
      await expect(page.locator(".cycle-actions a")).toHaveText("ゲーム一覧へ");
      await expect(page.locator(".cycle-result output")).not.toBeEmpty();
      await expect(page.locator("#status")).toBeHidden();
      await expect(page.locator("#controls")).toBeHidden();
      await press(page, ".cycle-actions button", "keyboard");
      await expect(page.locator("body")).toHaveAttribute(
        "data-cycle",
        "playing",
      );
      await expect(page.locator("#board")).toBeFocused();
      await activate(page, "#restart");
      await expect(page.locator(".cycle-start")).toBeFocused();
    }

    try {
      await use({
        step,
        context,
        pageSuffix,
        base,
        gamePage,
        open,
        activate,
        completed,
        nextStackShape,
        expectImage,
        start,
        restart,
      });
      expect(errors, "Uncaught page errors and HTTP failures").toEqual([]);
    } finally {
      if (testInfo.status !== testInfo.expectedStatus) {
        await testInfo.attach("environment", {
          body: JSON.stringify(
            {
              ...environment(),
              chromium: browser.version(),
              base,
              pageSuffix,
              viewport,
              random:
                "find: seed 12345; other simulated games: constant zero; touch: real",
              errors,
            },
            null,
            2,
          ),
          contentType: "application/json",
        });
      }
      for (const context of contexts) await context.close();
    }
  },
});
