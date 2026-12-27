import { expect, test } from "bun:test";
import { animations } from "../src/shared/animations";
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
test("UIアイコンは埋め込みSVGではなくSVGファイルを参照する", async () => {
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
