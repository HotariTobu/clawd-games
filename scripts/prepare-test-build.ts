import { cp } from "node:fs/promises";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

const directory = process.env.CLAWD_TEST_PROJECT;
if (!directory)
  throw new Error("The isolated test project has not been prepared");

async function run(...args: string[]) {
  const status = await Bun.spawn([process.execPath, ...args], {
    cwd: directory,
    stdout: "inherit",
    stderr: "inherit",
  }).exited;
  if (status !== 0) process.exit(status);
}

await run("scripts/generate-stack-outlines.ts");
await run("scripts/generate-find-silhouettes.ts");
await run("scripts/generate-cover.ts");
await run(
  "test",
  "tests/find.test.ts",
  "tests/stack-world.test.ts",
  "tests/stack-swing.test.ts",
);
await cp(join(directory, "src"), join(directory, "source-before"), {
  recursive: true,
});
await run("scripts/build.ts");
process.chdir(directory);
await import(
  pathToFileURL(join(directory, "scripts/serve-test-build.ts")).href
);
