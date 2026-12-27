import { cp, mkdtemp, rm, symlink } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect } from "bun:test";
import { projectPath } from "../../scripts/lib/paths";

export async function withProject(
  check: (
    directory: string,
    run: (script: string) => Promise<void>,
  ) => Promise<void>,
) {
  const directory = await mkdtemp(join(tmpdir(), "clawd-project-test-"));
  const run = async (script: string) => {
    const child = Bun.spawn(
      [process.execPath, join(directory, "scripts", script)],
      {
        cwd: directory,
        env: { ...process.env, SITE_URL: "https://build.example/clawd-games" },
        stdout: "pipe",
        stderr: "pipe",
      },
    );
    const [output, error] = await Promise.all([
      new Response(child.stdout).text(),
      new Response(child.stderr).text(),
    ]);
    expect(await child.exited, output + error).toBe(0);
  };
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
