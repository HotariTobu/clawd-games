import { test as base } from "@playwright/test";

export const test = base.extend({
  baseURL: async ({}, use) => {
    const origin = process.env.CLAWD_TEST_ORIGIN;
    if (!origin) throw new Error("The published build server has not started");
    await use(`${origin}/clawd-games`);
  },
});
