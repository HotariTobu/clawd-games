declare global {
  interface Window {
    inputEvents: {
      type: string;
      target: string;
      time: number;
      phase?: string;
    }[];
  }
}
import {
  chromium,
  type BrowserContextOptions,
  expect,
  type BrowserContext,
  type Page,
} from "@playwright/test";
import assert from "node:assert/strict";
import { join } from "node:path";
import {
  artifactDirectory as createArtifactDirectory,
  environment,
} from "../helpers/diagnostics";
import type { GameId } from "../../src/shared/catalog";
import { projectPath } from "../../scripts/lib/paths";

type Input = "keyboard" | "mouse" | "touch";
export type BrowserSuite = {
  step(name: string): void;
  context(options?: BrowserContextOptions): Promise<BrowserContext>;
  pageSuffix: string;
  base: string;
  artifactDirectory: string;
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
export async function runScenario(name: string, scenario: BrowserScenario) {
  const artifactDirectory = await createArtifactDirectory("clawd-browser-");
  const started = performance.now();
  const steps: { name: string; elapsed: number }[] = [];
  function step(label: string) {
    const entry = {
      name: label,
      elapsed: Math.round(performance.now() - started),
    };
    steps.push(entry);
    if (steps.length > 100) steps.shift();
  }
  console.log(`[scenario] START ${name}`);
  const browser = await chromium.launch({ headless: true });
  const errors: string[] = [];
  const contexts: BrowserContext[] = [];
  async function context(options: BrowserContextOptions = {}) {
    const context = await browser.newContext(options);
    contexts.push(context);
    await context.tracing.start({
      screenshots: true,
      snapshots: true,
      sources: true,
    });
    await context.addInitScript(() => {
      window.inputEvents = [];
      for (const type of [
        "pointerdown",
        "pointerup",
        "pointercancel",
        "touchstart",
        "touchend",
        "touchcancel",
        "click",
      ]) {
        document.addEventListener(
          type,
          (event) => {
            const target =
              event.target instanceof Element
                ? (event.target.closest("button, a") ?? event.target)
                : null;
            window.inputEvents.push({
              type,
              target: target
                ? `${target.tagName}#${target.id}.${target.className}`
                : "",
              time: event.timeStamp,
              phase: document.body?.dataset.cycle,
            });
            if (window.inputEvents.length > 100) window.inputEvents.shift();
          },
          true,
        );
      }
    });
    context.on("page", (page) => {
      page.on("response", (response) => {
        if (response.status() >= 400)
          errors.push(`${response.status()} ${response.url()}`);
      });
      page.on("pageerror", (error) => errors.push(String(error)));
    });
    return context;
  }
  let viewport = { width: 1000, height: 900 };
  async function gamePage(slug: GameId, touch = false) {
    for (const context of contexts.splice(0)) {
      await context.tracing.stop();
      await context.close();
    }
    step(
      `open ${slug}; viewport=${JSON.stringify(touch ? { width: 390, height: 844 } : viewport)}; clock=${touch ? "real" : "frozen"}`,
    );
    const gameContext = await context({
      viewport: touch ? { width: 390, height: 844 } : viewport,
      hasTouch: touch,
      isMobile: touch,
    });
    if (!touch)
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
    await expect(target.locator("body")).toHaveAttribute("data-cycle", "ready");
    await expect(target.locator(".cycle-start")).toBeVisible();
    return target;
  }
  async function press(target: Page, selector: string, input: Input) {
    step(`${input} ${selector} @ ${target.url()}`);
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
  }
  async function start(target: Page, input: Input = "keyboard") {
    await expect(target.locator("body")).toHaveAttribute("data-cycle", "ready");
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
    await expect(target.locator("body")).toHaveAttribute("data-cycle", "ready");
    await expect(target.locator(".cycle-start")).toBeVisible();
  }
  const pageSuffix = process.env.PAGE_SUFFIX ?? "";
  const base = process.env.BASE_URL ?? "http://localhost:3000";
  async function expectImage(target: Page, selector: string, name: string) {
    const expected = Buffer.from(
      await Bun.file(projectPath(`src/assets/clawd/${name}.png`)).arrayBuffer(),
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
      ].map((b) => [b.style.left, b.style.top, b.style.width, b.style.height]),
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
    await expect(page.locator("body")).toHaveAttribute("data-cycle", "result");
    await expect(
      page.getByRole("button", { name: "もう一度", exact: true }),
    ).toBeFocused();
    await expect(page.locator(".cycle-result h2")).toHaveText(
      slug === "stack" ? "おしまい" : "クリア",
    );
    await expect(page.locator(".cycle-result output")).not.toBeEmpty();
    await expect(page.locator(".cycle-actions a")).toHaveText("ゲーム一覧へ");
    await press(page, ".cycle-actions button", "keyboard");
    await expect(page.locator("body")).toHaveAttribute("data-cycle", "playing");
    await expect(page.locator("#board")).toBeFocused();
    await activate(page, "#restart");
    await expect(page.locator(".cycle-start")).toBeFocused();
  }
  try {
    await scenario({
      step,
      context,
      pageSuffix,
      base,
      artifactDirectory,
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
    assert.deepEqual(errors, []);
    console.log(
      `[scenario] PASS ${name} (${Math.round(performance.now() - started)}ms)`,
    );
  } catch (error) {
    const failure = {
      scenario: name,
      base,
      pageSuffix,
      environment: { ...environment(), chromium: browser.version() },
      elapsed: Math.round(performance.now() - started),
      steps,
      errors,
      error:
        error instanceof Error
          ? { message: error.message, stack: error.stack }
          : String(error),
    };
    console.error(
      `[scenario] FAIL ${name}; base=${base}; last step=${steps.at(-1)?.name ?? "setup"}; artifacts=${artifactDirectory}`,
    );
    console.error(JSON.stringify(failure, null, 2));
    await Bun.write(
      join(artifactDirectory, "failure.json"),
      JSON.stringify(failure, null, 2),
    ).catch(console.error);
    for (const [index, context] of contexts.entries()) {
      for (const [pageIndex, target] of context.pages().entries()) {
        const prefix = join(artifactDirectory, `failure-${index}-${pageIndex}`);
        const captures = await Promise.allSettled([
          target.screenshot({
            path: `${prefix}.png`,
            timeout: 5000,
            animations: "disabled",
          }),
          target.content().then((html) => Bun.write(`${prefix}.html`, html)),
          target
            .evaluate(() => ({
              url: location.href,
              phase: document.body.dataset.cycle,
              active: document.activeElement?.outerHTML,
              events: window.inputEvents,
            }))
            .then(async (state) => {
              console.error(JSON.stringify(state));
              await Bun.write(`${prefix}.json`, JSON.stringify(state, null, 2));
            }),
        ]);
        for (const capture of captures) {
          if (capture.status === "rejected")
            console.error(`[artifacts] ${prefix}: ${String(capture.reason)}`);
        }
      }
      await context.tracing
        .stop({ path: join(artifactDirectory, `trace-${index}.zip`) })
        .catch(console.error);
    }
    throw error;
  } finally {
    await browser.close();
  }
}
