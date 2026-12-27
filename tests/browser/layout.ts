import { expect, type Page } from "@playwright/test";

export async function expectFits(page: Page, selector: string) {
  const clipped = await page.locator(selector).evaluateAll((elements) => {
    const failures: string[] = [];
    let visible = 0;
    for (const element of elements) {
      if (!element.checkVisibility()) continue;
      visible++;
      const rect = element.getBoundingClientRect();
      let left = 0,
        top = 0,
        right = innerWidth,
        bottom = innerHeight;
      for (
        let parent = element.parentElement;
        parent;
        parent = parent.parentElement
      ) {
        const style = getComputedStyle(parent),
          bounds = parent.getBoundingClientRect();
        if (style.overflowX !== "visible") {
          left = Math.max(left, bounds.left);
          right = Math.min(right, bounds.right);
        }
        if (style.overflowY !== "visible") {
          top = Math.max(top, bounds.top);
          bottom = Math.min(bottom, bounds.bottom);
        }
      }
      if (
        rect.width <= 0 ||
        rect.height <= 0 ||
        rect.left < left - 1 ||
        rect.right > right + 1 ||
        rect.top < top - 1 ||
        rect.bottom > bottom + 1
      )
        failures.push(
          `${element.tagName}#${element.id}.${element.className}: ${JSON.stringify(rect.toJSON())} outside ${JSON.stringify({ left, top, right, bottom })}`,
        );
    }
    if (!visible)
      failures.push(`No visible elements for ${elements.length} matches`);
    return failures;
  });
  expect(clipped, `${page.url()}: clipped or off-screen elements`).toEqual([]);
}
