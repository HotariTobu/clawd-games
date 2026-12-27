import { cp, mkdtemp, rm, symlink } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { runBun } from "./process";
import { projectPath } from "../../scripts/lib/paths";

export async function withProject(
  check: (
    directory: string,
    run: (script: string) => Promise<void>,
  ) => Promise<void>,
) {
  const directory = await mkdtemp(join(tmpdir(), "clawd-project-test-"));
  const run = (script: string) =>
    runBun([join(directory, "scripts", script)], {
      cwd: join(directory, "scripts"),
      env: { SITE_URL: "https://build.example/clawd-games" },
    });
  try {
    for (const name of ["scripts", "src", "package.json"]) {
      await cp(projectPath(name), join(directory, name), { recursive: true });
    }
    await symlink(
      projectPath("node_modules"),
      join(directory, "node_modules"),
      "dir",
    );
    await check(directory, run);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
}
