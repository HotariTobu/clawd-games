import { version as playwright } from "@playwright/test/package.json";

export function environment() {
  return {
    platform: process.platform,
    arch: process.arch,
    runtime: process.versions.bun
      ? `bun ${process.versions.bun}`
      : `node ${process.version}`,
    playwright,
    revision: process.env.GITHUB_SHA,
    run: process.env.GITHUB_RUN_ID,
    attempt: process.env.GITHUB_RUN_ATTEMPT,
  };
}
