import { expect, type Page } from "@playwright/test";

export async function expectFits(page: Page, selector: string) {
  const elements = page.locator(selector).filter({ visible: true });
  expect(await elements.count(), `${page.url()}: ${selector}`).toBeGreaterThan(
    0,
  );
  for (const element of await elements.all()) {
    await expect(element).toBeInViewport({ ratio: 1 });
    await expect
      .poll(
        () =>
          element
            .evaluate((element) => {
              const rect = element.getBoundingClientRect();
              const style = getComputedStyle(element);
              return {
                textFits:
                  element.scrollWidth <= element.clientWidth + 1 &&
                  element.scrollHeight <= element.clientHeight + 1,
                clipped:
                  ["hidden", "clip"].includes(style.overflowX) ||
                  ["hidden", "clip"].includes(style.overflowY),
                width: rect.width,
                height: rect.height,
              };
            })
            .then(
              ({ textFits, clipped, width, height }) =>
                width > 0 && height > 0 && (!clipped || textFits),
            ),
        { message: `${selector}: content must not be clipped` },
      )
      .toBe(true);
    if (
      (await element.evaluate((element) =>
        element.matches("button, a, [role=button]"),
      )) &&
      (await element.isEnabled())
    )
      await element.click({ trial: true });
  }
}
