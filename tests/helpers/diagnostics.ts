import { version as playwright } from "@playwright/test/package.json";
import { mkdir, mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

export function environment() {
  return {
    platform: process.platform,
    arch: process.arch,
    bun: Bun.version,
    playwright,
  };
}

export async function artifactDirectory(
  prefix: string,
  root = process.env.ARTIFACT_DIR ?? tmpdir(),
) {
  await mkdir(root, { recursive: true });
  return mkdtemp(join(root, prefix));
}
