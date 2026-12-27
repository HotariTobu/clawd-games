import { expect, test } from "bun:test";
import { characters } from "../src/shared/characters";
import { hideCharacters } from "../src/shared/variations";
import { projectPath } from "../scripts/lib/paths";

test("手や拘束を含む絵柄はかくれんぼや歩行の対象に含めない", () => {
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

test("広場は全10問を異なる絵柄で出せ、鏡や手と一体の絵柄を配置しない", () => {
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

test("各キャラクターに重複のない画像が存在する", async () => {
  expect(new Set(characters.map((c) => c.image)).size).toBe(characters.length);
  for (const character of characters) {
    expect(
      await Bun.file(
        projectPath(`src/assets/clawd/${character.image}.png`),
      ).exists(),
    ).toBe(true);
  }
});
