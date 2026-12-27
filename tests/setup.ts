import type { FullConfig } from "@playwright/test";
import { cp, mkdir, mkdtemp, rm, symlink } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { projectPath } from "../scripts/lib/paths";

export default async function setup(config: FullConfig) {
  if (config.filteredProjects.every((project) => project.name === "artwork"))
    return;
  const directory = await mkdtemp(join(tmpdir(), "clawd-project-test-"));
  const cleanup = () => rm(directory, { recursive: true, force: true });
  try {
    for (const name of [
      "scripts",
      "src",
      "package.json",
      "tests/helpers",
      "tests/find.test.ts",
      "tests/stack-world.test.ts",
      "tests/stack-swing.test.ts",
    ])
      await cp(projectPath(name), join(directory, name), { recursive: true });
    await symlink(
      projectPath("node_modules"),
      join(directory, "node_modules"),
      "dir",
    );
    for (const output of [
      "src/games/stack/outlines.ts",
      "src/games/find/silhouettes.ts",
      "src/assets/social/cover.png",
    ])
      await rm(join(directory, output));
    const home = join(directory, "src/index.html");
    await Bun.write(
      home,
      (await Bun.file(home).text())
        .replace(/<title>.*?<\/title>/, "<title>stale title</title>")
        .replace(
          /<nav id="game-grid"[\s\S]*?<\/nav>/,
          '<nav id="game-grid"></nav>',
        ),
    );
    await Bun.write(join(directory, "dist/obsolete.txt"), "old output");
    await mkdir(join(directory, "public"));
    await symlink("../dist", join(directory, "public/clawd-games"), "dir");
    process.env.CLAWD_TEST_PROJECT = directory;
    return cleanup;
  } catch (error) {
    await cleanup();
    throw error;
  }
}
