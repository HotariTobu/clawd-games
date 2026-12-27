import {
  test as baseTest,
  expect,
  type BrowserContextOptions,
  type BrowserContext,
  type Page,
} from "@playwright/test";
import assert from "node:assert/strict";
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
  setViewport(viewport: { width: number; height: number }): void;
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
      const context = await browser.newContext(options);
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
    let viewport = { width: 1000, height: 900 };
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
      await expect(target.locator(".cycle-start")).toBeVisible();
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
      await press(target, ".cycle-start", input);
      await expect(target.locator("body")).toHaveAttribute(
        "data-cycle",
        "playing",
      );
      await expect(target.locator(".cycle-overlay")).toBeHidden();
    }
    async function restart(target: Page, input: Input = "keyboard") {
      await press(target, "#restart", input);
      await expect(target.locator("body")).toHaveAttribute(
        "data-cycle",
        "ready",
      );
      await expect(target.locator(".cycle-start")).toBeVisible();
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
    const preview = (page: Page) =>
      page.locator("#board").evaluate((e) => ({
        cast: [
          ...e.querySelectorAll(
            ".find-clue img, .memory-card img, .hidden-friend",
          ),
        ].map((i) => i.getAttribute("src")),
        pieces: [
          ...e.querySelectorAll<HTMLElement>(
            ".find-resident, .move-piece, .stack-held",
          ),
        ].map((b) => [
          b.style.left,
          b.style.top,
          b.style.width,
          b.style.height,
        ]),
        guide: e.querySelector("path")?.getAttribute("d"),
        cushion: e.querySelector(".launch-cushion")?.getAttribute("style"),
      }));
    async function open(slug: GameId) {
      const page = await gamePage(slug);
      await expect(page.locator(".cycle-start")).toBeFocused();
      const before = await preview(page);
      await start(page);
      await expect(page.locator("#board")).toBeFocused();
      assert.deepEqual(
        await preview(page),
        before,
        `${slug}: preview changed on start`,
      );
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
      await expect(page.locator(".cycle-result output")).not.toBeEmpty();
      await expect(page.locator(".cycle-actions a")).toHaveText("ゲーム一覧へ");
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
        setViewport(value) {
          viewport = value;
        },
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
        for (const [i, context] of contexts.entries()) {
          for (const [j, page] of context.pages().entries()) {
            try {
              await testInfo.attach(`page-${i}-${j}.html`, {
                body: await page.content(),
                contentType: "text/html",
              });
            } catch (error) {
              console.error(`Cannot attach page ${i}/${j}: ${error}`);
            }
          }
        }
      }
      for (const context of contexts) await context.close();
    }
  },
});
