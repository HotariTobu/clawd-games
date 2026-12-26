declare global {
  interface Window {
    previewNodes: Element[];
    originalCards: Element[];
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
  expect,
  type BrowserContext,
  type Page,
} from "@playwright/test";
import assert from "node:assert/strict";
import { mkdir, mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { projectPath } from "../scripts/lib/paths";
import { characters } from "../src/shared/characters";
import { Moving, generatedRooms } from "../src/games/move/model";

const browser = await chromium.launch({ headless: true });
const artifactRoot = process.env.ARTIFACT_DIR ?? tmpdir();
await mkdir(artifactRoot, { recursive: true });
const artifactDirectory = await mkdtemp(join(artifactRoot, "clawd-browser-"));
const errors: string[] = [];
const contexts: BrowserContext[] = [];
async function observe(context: BrowserContext) {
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
}
const context = await browser.newContext({
  viewport: { width: 1000, height: 900 },
});
await observe(context);
const page = await context.newPage();
async function start(target: Page) {
  await expect(target.locator("body")).toHaveAttribute("data-cycle", "ready");
  await expect(target.locator(".cycle-start")).toBeVisible();
  if (target === page) await target.locator(".cycle-start").click();
  else await target.locator(".cycle-start").tap();
  await expect(target.locator("body")).toHaveAttribute("data-cycle", "playing");
  await expect(target.locator(".cycle-overlay")).toBeHidden();
}
async function restart(target: Page) {
  if (target === page) await target.locator("#restart").click();
  else await target.locator("#restart").tap();
  await expect(target.locator("body")).toHaveAttribute("data-cycle", "ready");
  await expect(target.locator(".cycle-start")).toBeVisible();
}
await page.addInitScript(() => {
  Math.random = () => 0;
});
const base = process.env.BASE_URL ?? "http://localhost:3000";
async function expectImage(selector: string, name: string, target = page) {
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
const preview = () =>
  page.locator("#board").evaluate((e) => ({
    cast: [
      ...e.querySelectorAll(".find-clue img, .memory-card img, .hidden-friend"),
    ].map((i) => i.getAttribute("src")),
    pieces: [
      ...e.querySelectorAll<HTMLElement>(
        ".find-resident, .move-piece, .stack-held",
      ),
    ].map((b) => [b.style.left, b.style.top, b.style.width, b.style.height]),
    guide: e.querySelector("path")?.getAttribute("d"),
    cushion: e.querySelector(".launch-cushion")?.getAttribute("style"),
  }));
async function open(slug: string) {
  await page.goto(`${base}/games/${slug}${process.env.PAGE_SUFFIX ?? ""}`, {
    waitUntil: "networkidle",
  });
  await page.clock.install();
  await expect(page.locator(".cycle-start")).toBeFocused();
  await page.evaluate(() => {
    window.previewNodes = [
      ...document.querySelectorAll("#board button, #board canvas"),
    ];
  });
  const before = await preview();
  await page.keyboard.press("Enter");
  await expect(page.locator("#board")).toBeFocused();
  assert(
    await page.evaluate(() =>
      window.previewNodes.every((e: Element) => e.isConnected),
    ),
    slug,
  );
  assert.deepEqual(
    await preview(),
    before,
    `${slug}: preview changed on start`,
  );
}
async function activate(selector: string) {
  for (let i = 0; i < 100; i++) {
    if (
      await page.locator(selector).evaluate((e) => e === document.activeElement)
    ) {
      await page.keyboard.press("Enter");
      return;
    }
    await page.keyboard.press("Tab");
  }
  throw new Error(`Unreachable keyboard target: ${selector}`);
}
async function completed(slug: string) {
  await expect(page.locator("body")).toHaveAttribute("data-cycle", "result");
  await expect(
    page.getByRole("button", { name: "もう一度", exact: true }),
  ).toBeFocused();
  await expect(page.locator(".cycle-result h2")).toHaveText(
    slug === "stack" ? "おしまい" : "クリア",
  );
  assert((await page.locator(".cycle-result output").innerText()).length > 4);
  await expect(page.locator(".cycle-actions a")).toHaveText("ゲーム一覧へ");
  await expect(page.locator(".cycle-actions .primary .ui-icon")).toHaveCSS(
    "filter",
    "brightness(0) invert(1)",
  );
  await page.keyboard.press("Enter");
  await expect(page.locator("#board")).toBeFocused();
  await activate("#restart");
  await expect(page.locator(".cycle-start")).toBeFocused();
  console.log(slug, "keyboard completion, replay, restart PASS");
}
try {
  const staticContext = await browser.newContext({
    javaScriptEnabled: false,
    viewport: { width: 390, height: 844 },
  });
  const staticPage = await staticContext.newPage();
  await staticPage.goto(`${base}/`, { waitUntil: "networkidle" });
  await expect(staticPage.locator(".game-card")).toHaveCount(8);
  await expect(staticPage.locator(".card-play .ui-icon").first()).toHaveCSS(
    "filter",
    "brightness(0) invert(1)",
  );
  await staticPage.locator(".game-card").nth(1).click();
  assert(
    staticPage.url().endsWith(`/games/find${process.env.PAGE_SUFFIX ?? ""}`),
  );
  await staticContext.close();
  await open("dance");
  assert(
    await page.locator(".ui-icon:visible").evaluateAll(async (es) => {
      await Promise.all(es.map((e) => (e as HTMLImageElement).decode()));
      return es.every(
        (e) =>
          e.tagName === "IMG" &&
          (e as HTMLImageElement).naturalWidth > 0 &&
          getComputedStyle(e).imageRendering === "auto",
      );
    }),
  );
  await open("pet");
  const pet = page.locator(".pet-friend");
  const petRect = (await pet.boundingBox())!;
  const px = petRect.x + petRect.width * 0.5,
    py = petRect.y + petRect.height * 0.45;
  await page.mouse.move(px, py);
  for (let i = 0; i < 5; i++) {
    await page.clock.runFor(80);
    await page.mouse.move(px + 45, py);
    await page.clock.runFor(80);
    await page.mouse.move(px, py);
  }
  assert(
    !["pet", "content", "dance"].includes(
      (await pet.getAttribute("data-mood"))!,
    ),
  );
  await activate("#restart");
  await page.keyboard.press("Enter");
  await page.mouse.move(px, py);
  await page.mouse.down();
  await page.clock.runFor(120);
  await page.mouse.move(px + 18, py);
  await page.clock.runFor(160);
  await page.mouse.move(px + 45, py);
  await expect(pet).not.toHaveAttribute("data-mood", "pet");
  await page.clock.runFor(280);
  await page.mouse.move(px, py);
  await expect(pet).toHaveAttribute("data-mood", "notice");
  for (const mood of ["relax", "pet", "pet", "pet", "content"]) {
    await page.clock.runFor(280);
    await page.mouse.move(px + 45, py);
    await page.clock.runFor(280);
    await page.mouse.move(px, py);
    await expect(pet).toHaveAttribute("data-mood", mood);
  }
  await page.mouse.up();
  await page.clock.runFor(1500);
  await expect(pet).toHaveAttribute("data-mood", "relax");
  await page.clock.runFor(1500);
  await expect(pet).toHaveAttribute("data-mood", "idle");
  await activate("#restart");
  await page.keyboard.press("Enter");
  await page.keyboard.press("Tab");
  await page.keyboard.press("ArrowLeft");
  await expect(pet).toHaveAttribute("data-mood", "notice");
  await page.keyboard.down("Space");
  await page.keyboard.up("Space");
  await expect(pet).toBeFocused();
  await activate("#restart");
  await expect(page.locator(".cycle-start")).toBeFocused();

  await open("find");
  const initialFacing = await page
    .locator(".find-resident .find-facing")
    .evaluateAll((es) => es.map((e) => e.getAttribute("data-mirrored")));
  assert(initialFacing.includes("true"));
  assert.equal(
    await page.locator(".find-clue .find-facing").getAttribute("data-mirrored"),
    initialFacing[0],
  );
  const heldPositions = await page.locator(".find-resident").evaluateAll((es) =>
    es.map((e) => ({
      name: e.querySelector("img")!.getAttribute("src")!,
      left: (e as HTMLElement).style.left,
      top: (e as HTMLElement).style.top,
    })),
  );
  await page.clock.runFor(5000);
  for (const [i, item] of heldPositions.entries()) {
    const character = characters.find((c) =>
      item.name.endsWith(`/${c.image}.png`),
    );
    if (character && !character.walk) {
      assert.deepEqual(
        await page
          .locator(`[data-index="${i}"]`)
          .evaluate((e) => [
            (e as HTMLElement).style.left,
            (e as HTMLElement).style.top,
          ]),
        [item.left, item.top],
      );
    }
  }
  assert.deepEqual(
    await page
      .locator(".find-resident .find-facing")
      .evaluateAll((es) => es.map((e) => e.getAttribute("data-mirrored"))),
    initialFacing,
  );
  const targets = new Set<string>();
  for (let i = 0; i < 10; i++) {
    targets.add((await page.locator(".find-clue img").getAttribute("src"))!);
    assert.equal(
      await page
        .locator(".find-clue .find-facing")
        .getAttribute("data-mirrored"),
      await page
        .locator('[data-index="0"] .find-facing')
        .getAttribute("data-mirrored"),
    );
    await activate('[data-index="0"]');
    await page.clock.runFor(950);
  }
  assert.equal(targets.size, 10);
  await completed("find");

  await open("hide");
  const friends = new Set<string>();
  for (let i = 0; i < 6; i++) {
    friends.add(
      (await page.locator(".hidden-friend").first().getAttribute("src"))!,
    );
    await page.clock.runFor(15000);
    await activate('[data-box="0"]');
    await expect(page.locator("#board")).toBeFocused();
    await page.clock.runFor(1700);
  }
  assert.equal(friends.size, 6, "six different hide-and-seek characters");
  await completed("hide");

  await open("dance");
  await expect(page.locator(".copy-dancer .ui-icon, .pose-arrow")).toHaveCount(
    0,
  );
  for (let n = 1; n <= 6; n++) {
    const sequence: string[] = [];
    await page.clock.runFor(700);
    for (let i = 0; i < n + 1; i++) {
      const direction = (await page
        .locator(".teacher")
        .getAttribute("data-pose"))!;
      sequence.push(direction);
      await expect(page.locator(".copy-turn")).toHaveText("お手本");
      await expect(page.locator(`[data-direction="${direction}"]`)).toHaveClass(
        /demonstrated/,
      );
      assert.equal(await page.locator(".copy-dot.current").count(), 1);
      await page.clock.runFor(850);
    }
    await expect(page.locator(".copy-turn")).toHaveText("まねしてね");
    assert.equal(
      await page.locator(".light-partner").evaluate((e) => {
        e.getAnimations().forEach((a) => a.finish());
        return getComputedStyle(e).opacity;
      }),
      "1",
    );
    if (n === 1) {
      await page.keyboard.press("ArrowRight");
      await expect(page.locator(".copy-turn")).toHaveText("もう一度見てみよう");
      await expect(page.locator("#board")).toHaveAttribute(
        "data-phase",
        "retry",
      );
      await page.clock.runFor(3400);
      await expect(page.locator("#board")).toHaveAttribute(
        "data-phase",
        "input",
      );
      await activate("#replay");
      await expect(page.locator("#board")).toBeFocused();
      await page.clock.runFor(2500);
    }
    for (const direction of sequence) {
      await page.keyboard.press(
        (
          { left: "ArrowLeft", right: "ArrowRight", up: "ArrowUp" } as Record<
            string,
            string
          >
        )[direction],
      );
      await expectImage(
        ".partner img",
        direction === "up" ? "clawd-dance" : `clawd-dance-${direction}`,
      );
    }
    await expect(page.locator(".copy-turn")).toHaveText("ぴったり！");
    assert.equal(await page.locator(".copy-dot.done").count(), sequence.length);
    await page.clock.runFor(800);
  }
  await completed("dance");

  await open("memory");
  await page.evaluate(() => {
    window.originalCards = [...document.querySelectorAll(".memory-card")];
  });
  const decks: string[][] = [];
  for (const [round, count] of [3, 4, 6].entries()) {
    await expect(page.locator("#board")).toHaveAttribute(
      "data-round",
      String(round + 1),
    );
    const deck = await page
      .locator(".memory-card:not([hidden]) img")
      .evaluateAll((es) => es.map((e) => e.getAttribute("src")!));
    assert.equal(new Set(deck).size, count);
    decks.push(deck);
    for (const name of new Set(deck))
      assert.equal(deck.filter((n) => n === name).length, 2);
    const known = new Map<number, string>();
    while (
      (await page.locator("body").getAttribute("data-cycle")) === "playing" &&
      (await page.locator("#board").getAttribute("data-round")) ===
        String(round + 1)
    ) {
      const indices = await page
        .locator(".memory-card.face-down:not([hidden])")
        .evaluateAll((es) =>
          es.map((e) => Number((e as HTMLElement).dataset.index)),
        );
      const pair = [...new Set(known.values())]
        .map((name) => indices.filter((i) => known.get(i) === name))
        .find((match) => match.length === 2);
      let pick = pair ?? indices.filter((i) => !known.has(i)).slice(0, 2);
      if (pick.length < 2) pick = indices.slice(0, 2);
      for (const i of pick) {
        await activate(`[data-index="${i}"]`);
        known.set(
          i,
          (await page.locator(`[data-index="${i}"] img`).getAttribute("src"))!,
        );
      }
      await page.clock.runFor(1000);
      assert(
        await page.evaluate(() =>
          window.originalCards.every(
            (e: Element, i: number) =>
              e === document.querySelectorAll(".memory-card")[i],
          ),
        ),
      );
    }
  }
  assert.notDeepEqual(decks[0], decks[1]);
  await completed("memory");
  await expect(page.locator("#board")).toHaveAttribute("data-round", "1");

  await open("move");
  const rooms = generatedRooms(() => 0);
  for (const room of rooms) {
    const model = new Moving(room, () => 0),
      solution = model.solve()!;
    for (const [i, placement] of solution.entries()) {
      await activate(`[data-piece="${i}"]`);
      if (model.rotations[i] !== placement.rotated) {
        await activate(".rotation-zone");
        await activate(`[data-piece="${i}"]`);
      }
      await activate(`[data-cell="${placement.y * room.width + placement.x}"]`);
    }
    await page.clock.runFor(1000);
  }
  await completed("move");

  await open("launch");
  await page.evaluate(() => {
    let state = 9876;
    Math.random = () => {
      state = (state * 1664525 + 1013904223) >>> 0;
      return state / 2 ** 32;
    };
  });
  await activate("#restart");
  const preparedCushion = await page
    .locator(".launch-cushion")
    .getAttribute("style");
  await page.keyboard.press("Enter");
  assert.equal(
    await page.locator(".launch-cushion").getAttribute("style"),
    preparedCushion,
  );
  const defaultGuide = await page
    .locator(".launch-guide path")
    .getAttribute("d");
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
  const moved = (await page.locator(".launch-clawd").boundingBox())!;
  assert(
    Math.abs(moved.x - launchBox.x - 12) < 0.1 &&
      Math.abs(moved.y - launchBox.y - 18) < 0.1,
  );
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
  await activate("#retry");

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
    await activate("#retry");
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
  await activate("#retry");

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
  await activate("#retry");
  assert.deepEqual(await cushionGeometry(), firstCushion);
  await page.keyboard.press("Tab");
  for (let i = 0; i < 15; i++) await page.keyboard.press("ArrowRight");
  for (let i = 0; i < 15; i++) await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Space");
  await page.clock.runFor(3500);
  await expect(page.locator(".launch-field")).toHaveAttribute(
    "data-phase",
    "aim",
  );
  assert.deepEqual(
    await cushionGeometry(),
    firstCushion,
    "miss must keep the same cushion",
  );
  const cushionRounds: number[][] = [];
  for (let round = 0; round < 5; round++) {
    cushionRounds.push(await cushionGeometry());
    const [cx, cy, cw] = await cushionGeometry();
    await expectImage(".launch-clawd img", "clawd");
    assert.equal(
      await page.locator(".launch-guide path").getAttribute("d"),
      defaultGuide,
    );
    let found: [number, number] | undefined;
    for (let dx = -15; dx <= 15 && !found; dx++)
      for (let dy = -15; dy <= 15; dy++) {
        const x = Math.max(-0.18, Math.min(0, dx * 0.012)),
          y = Math.max(0, Math.min(0.18, dy * 0.012));
        const length = Math.hypot(x, y),
          scale = length ? Math.min(1, 0.19 / length) : 1;
        const vx = -x * scale * 4.8,
          vy = -y * scale * 4.8,
          disc = vy * vy + 2 * 0.82 * (cy - (0.69 + y * scale));
        if (
          disc >= 0 &&
          Math.abs(
            0.19 + x * scale + vx * ((-vy + Math.sqrt(disc)) / 0.82) - cx,
          ) <
            cw / 2 - 0.03
        ) {
          found = [dx, dy];
          break;
        }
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
    await page.keyboard.press("Space");
    await expect(page.locator("#board")).toBeFocused();
    await page.clock.runFor(3500);
  }
  assert.equal(new Set(cushionRounds.map((c) => c[0])).size, 5);
  assert.equal(new Set(cushionRounds.map((c) => c[1])).size, 5);
  await expect(page.locator(".cycle-result output")).toContainText(
    "飛ばした回数：",
  );
  await page.screenshot({
    path: join(artifactDirectory, "clawd-result-desktop.png"),
  });
  await completed("launch");
  assert.notDeepEqual(
    await cushionGeometry(),
    firstCushion,
    "new game must deal a new course",
  );
  assert.equal(
    await page.locator(".launch-guide path").getAttribute("d"),
    defaultGuide,
  );

  await open("stack");
  await page.keyboard.press("Tab");
  for (let i = 0; i < 20; i++) await page.keyboard.press("ArrowLeft");
  await page.clock.runFor(2000);
  await page.keyboard.press("Space");
  await expect(page.locator("#board")).toBeFocused();
  await page.clock.runFor(6000);
  await expect(page.locator("body")).toHaveAttribute("data-cycle", "playing");
  await expect(page.locator(".stack-held")).toBeVisible();
  await expect(page.locator("#status")).toContainText("落ちた：1体");
  await activate(".stack-held");
  await page.clock.runFor(6000);
  await expect(page.locator("body")).toHaveAttribute("data-cycle", "playing");
  await activate("#restart");
  await expect(page.locator("#status")).toHaveText(
    "積んでいる：0体 · 落ちた：0体",
  );

  // Each new shape reaches the browser and settles as a real body.
  await open("stack");
  const seen = new Set<string>();
  for (let i = 0; i < 10; i++) {
    const held = page.locator(".stack-held");
    await expect(held).toBeVisible();
    seen.add((await held.getAttribute("data-image"))!);
    await activate(".stack-held");
    await page.clock.runFor(6000);
    await expect(page.locator("body")).toHaveAttribute("data-cycle", "playing");
  }
  assert.equal(seen.size, 10);
  console.log("stack: ten different illustrated shapes stacked PASS");

  await open("dance");
  await page.clock.runFor(2500);
  for (let i = 0; i < 20; i++) {
    if (
      await page
        .locator("#restart")
        .evaluate((e) => e === document.activeElement)
    )
      break;
    await page.keyboard.press("Tab");
  }
  await page.keyboard.press("ArrowRight");
  await expect(page.locator("#board")).toHaveAttribute("data-phase", "input");
  await page.locator('[data-direction="left"]').click();
  assert.equal(
    await page
      .locator('[data-direction="left"]')
      .evaluate((e) => getComputedStyle(e).outlineStyle),
    "none",
  );

  await open("find");
  await activate('[data-index="0"]');
  await activate("#restart");
  await page.keyboard.press("Enter");
  await page.clock.runFor(1000);
  await expect(page.locator("#status")).toHaveText("1 / 10 · × 0");
  assert.equal(await page.locator(".found").count(), 0);

  await open("memory");
  const names = await page
    .locator(".memory-card img")
    .evaluateAll((es) => es.map((e) => e.getAttribute("src")));
  const second = names.findIndex((name) => name !== names[0]);
  await activate('[data-index="0"]');
  await activate(`[data-index="${second}"]`);
  await activate("#restart");
  await page.keyboard.press("Enter");
  await activate('[data-index="0"]');
  await page.clock.runFor(1000);
  await expect(page.locator('[data-index="0"] img')).toBeVisible();
  await expect(page.locator("#status")).toHaveText("1 / 3 · 0 / 3組 · 0回");

  await open("launch");
  await page.keyboard.press("Tab");
  await page.keyboard.press("ArrowLeft");
  assert.notEqual(
    await page.locator(".launch-guide path").getAttribute("d"),
    defaultGuide,
  );
  await activate("#restart");
  assert.equal(
    await page.locator(".launch-guide path").getAttribute("d"),
    defaultGuide,
  );
  await page.keyboard.press("Enter");
  assert.equal(
    await page.locator(".launch-guide path").getAttribute("d"),
    defaultGuide,
  );

  for (const [width, height] of [
    [1440, 900],
    [390, 844],
    [320, 568],
    [844, 390],
    [667, 375],
  ]) {
    await page.setViewportSize({ width, height });
    for (const slug of [
      "pet",
      "find",
      "hide",
      "memory",
      "stack",
      "launch",
      "move",
      "dance",
    ]) {
      await open(slug);
      assert(
        await page.evaluate(
          () =>
            document.documentElement.scrollWidth === innerWidth &&
            document.documentElement.scrollHeight === innerHeight,
        ),
        `${slug}: ${width}x${height}`,
      );
      await activate("#restart");
      await page.clock.runFor(1500);
      await expect(page.locator("body")).toHaveAttribute("data-cycle", "ready");
      await expect(page.locator("#board")).toHaveAttribute("inert", "");
    }
    await open("memory");
    for (let round = 1; round <= 3; round++) {
      const deck = await page
        .locator(".memory-card:not([hidden]) img")
        .evaluateAll((es) => es.map((e) => e.getAttribute("src")));
      assert(
        await page.locator(".memory-grid").evaluate((e) => {
          const r = e.getBoundingClientRect(),
            board = e.closest("#board")!.getBoundingClientRect();
          return (
            r.left >= board.left - 1 &&
            r.right <= board.right + 1 &&
            r.top >= board.top - 1 &&
            r.bottom <= board.bottom + 1
          );
        }),
        `memory round ${round} overflows ${width}x${height}`,
      );
      for (const name of new Set(deck)) {
        for (const i of deck.flatMap((value, i) => (value === name ? [i] : [])))
          await activate(`[data-index="${i}"]`);
      }
      await page.clock.runFor(1000);
    }
    await expect(page.locator("body")).toHaveAttribute("data-cycle", "result");
    const fits = await page.locator(".cycle-result").evaluate((e) => {
      const r = e.getBoundingClientRect(),
        shell = e.closest(".play-shell")!.getBoundingClientRect();
      return (
        r.left >= shell.left &&
        r.right <= shell.right &&
        r.top >= shell.top &&
        r.bottom <= shell.bottom &&
        e.scrollWidth === e.clientWidth
      );
    });
    assert(fits, `result overflows ${width}x${height}`);
    await open("dance");
    const danceGeometry = () =>
      page
        .locator("#board, .copy-stage, .copy-dancer, .copy-keys")
        .evaluateAll((es) =>
          es.map((e) => {
            const r = e.getBoundingClientRect();
            return [r.x, r.y, r.width, r.height];
          }),
        );
    const watching = await danceGeometry();
    await page.clock.runFor(2500);
    await expect(page.locator("#replay")).toBeVisible();
    assert.deepEqual(
      await danceGeometry(),
      watching,
      `dance input shifts layout ${width}x${height}`,
    );
    await activate("#replay");
    await expect(page.locator("#replay")).toBeHidden();
    assert.deepEqual(
      await danceGeometry(),
      watching,
      `dance replay shifts layout ${width}x${height}`,
    );
    await page.clock.runFor(2500);
    await page.keyboard.press("ArrowLeft");
    await page.keyboard.press("ArrowLeft");
    assert.deepEqual(
      await danceGeometry(),
      watching,
      `dance feedback shifts layout ${width}x${height}`,
    );
    await open("stack");
    await page.keyboard.press("Tab");
    for (let i = 0; i < 20; i++) await page.keyboard.press("ArrowLeft");
    await page.clock.runFor(2000);
    await page.keyboard.press("Space");
    await page.clock.runFor(6000);
    await expect(page.locator("body")).toHaveAttribute("data-cycle", "playing");
    await expect(page.locator("#status")).toContainText("落ちた：1体");
    await expect(page.locator(".stack-held")).toBeVisible();
    console.log(
      width,
      height,
      "all games preview/start/restart, results and viewport PASS",
    );
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await open("find");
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
  await restart(page);
  await start(page);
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

  const touch = await browser.newContext({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  });
  await observe(touch);
  const mobile = await touch.newPage();
  await mobile.goto(`${base}/games/launch${process.env.PAGE_SUFFIX ?? ""}`, {
    waitUntil: "networkidle",
  });
  await mobile.clock.install();
  await start(mobile);
  await expectImage(".launch-clawd img", "clawd", mobile);
  const rect = (await mobile.locator(".launch-clawd").boundingBox())!,
    field = (await mobile.locator(".launch-field").boundingBox())!;
  const x = rect.x + rect.width / 2,
    y = rect.y + rect.height / 2;
  const cdp = await touch.newCDPSession(mobile);
  await cdp.send("Input.dispatchTouchEvent", {
    type: "touchStart",
    touchPoints: [{ x, y }],
  });
  await expectImage(".launch-clawd img", "clawd-pinch", mobile);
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
  await expectImage(".launch-clawd img", "clawd-gunyari", mobile);
  await mobile.goto(`${base}/games/pet${process.env.PAGE_SUFFIX ?? ""}`, {
    waitUntil: "networkidle",
  });
  await mobile.clock.install();
  await start(mobile);
  const petBox = (await mobile.locator(".pet-friend").boundingBox())!;
  const tx = petBox.x + petBox.width / 2,
    ty = petBox.y + petBox.height * 0.45;
  const finger = async (
    type: "touchStart" | "touchMove" | "touchEnd" | "touchCancel",
    x: number,
  ) =>
    cdp.send("Input.dispatchTouchEvent", {
      type,
      touchPoints:
        type === "touchEnd" || type === "touchCancel" ? [] : [{ x, y: ty }],
    });
  await finger("touchStart", tx);
  await mobile.clock.runFor(120);
  await finger("touchMove", tx + 18);
  await mobile.clock.runFor(160);
  await finger("touchMove", tx + 42);
  await mobile.clock.runFor(280);
  await finger("touchMove", tx);
  await expect(mobile.locator(".pet-friend")).toHaveAttribute(
    "data-mood",
    "notice",
  );
  for (const mood of ["relax", "pet"]) {
    await mobile.clock.runFor(280);
    await finger("touchMove", tx + 42);
    await mobile.clock.runFor(280);
    await finger("touchMove", tx);
    await expect(mobile.locator(".pet-friend")).toHaveAttribute(
      "data-mood",
      mood,
    );
  }
  await finger("touchEnd", tx);
  await restart(mobile);
  await start(mobile);
  await finger("touchStart", tx);
  await mobile.clock.runFor(500);
  await expect(mobile.locator(".pet-friend")).toHaveAttribute(
    "data-mood",
    "pinch",
  );
  await finger("touchCancel", tx);
  await expect(mobile.locator(".pet-friend")).toHaveAttribute(
    "data-mood",
    "idle",
  );
  await cdp.detach();
  await touch.close();
  assert.deepEqual(errors, []);
} catch (error) {
  console.error(`Browser failure artifacts: ${artifactDirectory}`);
  for (const [index, context] of contexts.entries()) {
    for (const [pageIndex, target] of context.pages().entries()) {
      const prefix = join(artifactDirectory, `failure-${index}-${pageIndex}`);
      await Promise.allSettled([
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
    }
    await context.tracing
      .stop({ path: join(artifactDirectory, `trace-${index}.zip`) })
      .catch(console.error);
  }
  throw error;
} finally {
  await browser.close();
}
