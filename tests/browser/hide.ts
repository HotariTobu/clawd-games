import { expect } from "@playwright/test";
import assert from "node:assert/strict";
import type { BrowserScenario } from "./harness";

export const hide: BrowserScenario = async (suite) => {
  const { open, activate, completed } = suite;
  const page = await open("hide");
  const friends = new Set<string>();
  for (let i = 0; i < 6; i++) {
    suite.step(`hide: round ${i + 1}/6`);
    friends.add(
      (await page.locator(".hidden-friend").first().getAttribute("src"))!,
    );
    await page.clock.runFor(15000);
    await activate(page, '[data-box="0"]');
    await expect(page.locator("#board")).toBeFocused();
    await page.clock.runFor(1700);
  }
  assert.equal(friends.size, 6, "six different hide-and-seek characters");
  await completed(page, "hide");
};
