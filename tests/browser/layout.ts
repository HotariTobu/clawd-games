import { expect, type Page } from "@playwright/test";

export async function expectFits(page: Page, selector: string) {
  const elements = page.locator(selector).filter({ visible: true });
  expect(await elements.count(), `${page.url()}: ${selector}`).toBeGreaterThan(
    0,
  );
  for (const element of await elements.all())
    await expect(element).toBeInViewport({ ratio: 1 });
}
