import { expect, test } from "bun:test";
import { animations } from "../src/shared/animations";
import { games } from "../src/shared/catalog";
import { characters } from "../src/shared/characters";
import { icon } from "../src/shared/icons";
import { projectPath } from "../scripts/lib/paths";

test("すべてのアニメーション素材が存在する", async () => {
  for (const frames of Object.values(animations)) {
    for (const [file, duration] of frames) {
      expect(
        await Bun.file(projectPath(`src/assets/clawd/${file}.png`)).exists(),
      ).toBe(true);
      expect(duration).toBeGreaterThan(0);
    }
  }
});
test("登録した全ゲームにHTMLと実装が存在する", async () => {
  for (const game of games) {
    expect(
      await Bun.file(projectPath(`src/games/${game.id}/index.html`)).exists(),
    ).toBe(true);
    expect(
      await Bun.file(projectPath(`src/games/${game.id}/main.ts`)).exists(),
    ).toBe(true);
  }
});

test("各キャラクターに動作が定義され、UIアイコンはSVGファイルを参照する", async () => {
  for (const character of characters)
    expect(character.motion.length).toBeGreaterThan(0);
  for (const name of [
    "list",
    "replay",
    "play",
    "left",
    "right",
    "up",
    "rotate",
  ] as const) {
    expect(icon(name)).not.toContain("<svg");
    expect(
      await Bun.file(projectPath(`src/assets/icons/${name}.svg`)).text(),
    ).toContain('xmlns="http://www.w3.org/2000/svg"');
  }
});

test("手や拘束を含む絵柄はかくれんぼや歩行の対象に含めない", async () => {
  const { hideCharacters } = await import("../src/shared/variations");
  for (const name of [
    "clawd-chained",
    "clawd-limited",
    "clawd-guriguri",
    "clawd-palm-sized",
    "clawd-squished",
    "clawd-in-the-mirror-room",
  ]) {
    expect(hideCharacters).not.toContain(name);
    expect(characters.find((c) => c.image === name)!.walk).toBe(false);
  }
});

test("広場には鏡や手と一体になった絵柄を配置しない", () => {
  const meadow = characters
    .filter((character) => character.meadow)
    .map((character) => character.image);
  for (const name of [
    "clawd-guriguri",
    "clawd-palm-sized",
    "clawd-squished",
    "clawd-in-the-mirror-room",
  ])
    expect(meadow).not.toContain(name);
  expect(meadow.length).toBeGreaterThanOrEqual(10);
});

test("各キャラクターに重複のない画像が存在し、アニメーションの中間画像は含めない", async () => {
  expect(new Set(characters.map((c) => c.image)).size).toBe(characters.length);
  for (const character of characters) {
    expect(
      await Bun.file(
        projectPath(`src/assets/clawd/${character.image}.png`),
      ).exists(),
    ).toBe(true);
    expect(character.image).not.toMatch(/blink|flow-|fall-|inhale|stroke/);
  }
});
