import { expect, test } from "bun:test";
import { animations } from "../src/shared/animations";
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
