import { test, expect } from "@playwright/test";
import { expectFits } from "./browser/layout";

test("収まり判定は要素不在・親による切れ・画面外を拒否し、非表示の要素を除外する", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.setContent(
    '<div style="width:20px;height:20px;overflow:hidden"><div id="clipped" style="width:100px;height:20px"></div></div><div id="outside" style="position:absolute;left:330px;width:20px;height:20px"></div><div id="valid" style="width:10px;height:10px"></div><div id="hidden" hidden></div>',
  );
  await expect(expectFits(page, "#missing")).rejects.toThrow(
    "No visible elements",
  );
  await expect(expectFits(page, "#clipped")).rejects.toThrow("outside");
  await expect(expectFits(page, "#outside")).rejects.toThrow("outside");
  await expectFits(page, "#valid, #hidden");
});
