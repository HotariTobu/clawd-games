import { test, expect } from "bun:test";
import { cp, mkdtemp, rm, mkdir } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { withProject } from "./helpers/project";
import { projectPath } from "../scripts/lib/paths";

test("意図的な輪郭・ブラウザ・タイムアウトの失敗をレポートと証拠から追える", async () => {
  const root = process.env.ARTIFACT_DIR ?? tmpdir();
  await mkdir(root, { recursive: true });
  const artifacts = await mkdtemp(join(root, "clawd-runner-diagnostics-"));
  let succeeded = false;
  try {
    await withProject(async (directory) => {
      await cp(projectPath("tests"), join(directory, "tests"), {
        recursive: true,
      });
      const outline = join(directory, "src/games/find/silhouettes.ts");
      const source = await Bun.file(outline).text();
      const corrupted = source.replace(
        /^ {2}"clawd-dede": .*$/m,
        '  "clawd-dede": [[0, 0, 1, 1]],',
      );
      expect(corrupted).not.toBe(source);
      await Bun.write(outline, corrupted);
      await Bun.write(
        join(directory, "tests/diagnostic.pw.ts"),
        `
        import { test } from "./browser/harness";
        import { expect } from "@playwright/test";
        test("browser failure fixture", async ({ suite }) => {
          const page = await (await suite.context()).newPage();
          await page.setContent('<button id="fixture">fixture</button>');
          await test.step("fixture assertion", async () => { expect(1, "intentional assertion").toBe(2); });
        });
        test("timeout fixture", async ({ suite }, testInfo) => {
          testInfo.setTimeout(500);
          const page = await (await suite.context()).newPage();
          await page.setContent('<p>waiting fixture</p>');
          await page.waitForTimeout(10000);
        });
      `,
      );
      await Bun.write(
        join(directory, "tests/diagnostic.config.ts"),
        `
        import config from "./playwright.config";
        export default { ...config, testMatch: [/generation\\.artwork\\.pw\\.ts$/, /diagnostic\\.pw\\.ts$/], reporter: [["json", { outputFile: ${JSON.stringify(join(artifacts, "report.json"))} }]] };
      `,
      );
      const child = Bun.spawn(
        [
          process.execPath,
          "--bun",
          "x",
          "--no-install",
          "playwright",
          "test",
          "--config",
          "tests/diagnostic.config.ts",
        ],
        {
          cwd: directory,
          env: {
            ...process.env,
            ARTIFACT_DIR: artifacts,
            PW_TARGET: "fixture",
            CLAWD_BUN: process.execPath,
          },
          stdout: "pipe",
          stderr: "pipe",
          timeout: 25_000,
        },
      );
      const [stdout, stderr, code] = await Promise.all([
        new Response(child.stdout).text(),
        new Response(child.stderr).text(),
        child.exited,
      ]);
      expect(code, stdout + stderr).toBe(1);
      const report = await Bun.file(join(artifacts, "report.json")).json();
      type Result = {
        status: string;
        errors: { message: string }[];
        attachments: { name: string; path?: string; body?: string }[];
        steps?: { title: string }[];
      };
      type Suite = {
        suites?: Suite[];
        specs?: { title: string; tests: { results: Result[] }[] }[];
      };
      const cases = (suite: Suite): { title: string; result: Result }[] => [
        ...(suite.specs ?? []).flatMap((spec) =>
          spec.tests.map((test) => ({
            title: spec.title,
            result: test.results[0],
          })),
        ),
        ...(suite.suites ?? []).flatMap(cases),
      ];
      const results = cases(report);
      expect(
        results.filter((item) => item.result.status === "passed"),
      ).toHaveLength(1);
      const browser = results.find(
        (item) => item.title === "browser failure fixture",
      )!.result;
      const timeout = results.find(
        (item) => item.title === "timeout fixture",
      )!.result;
      expect(browser.status).toBe("failed");
      expect(
        browser.errors.some((error) =>
          error.message.includes("intentional assertion"),
        ),
      ).toBe(true);
      expect(timeout.status).toBe("timedOut");
      for (const result of [browser, timeout]) {
        expect(result.attachments.some((item) => item.name === "trace")).toBe(
          true,
        );
        expect(
          result.attachments.some((item) => item.name === "screenshot"),
        ).toBe(true);
        expect(
          result.attachments.some((item) => item.name.endsWith(".html")),
        ).toBe(true);
      }
      const failed = results.find((item) =>
        item.title.startsWith("src/games/find/silhouettes.ts"),
      )!.result;
      expect(failed.status).toBe("failed");
      const attachment = failed.attachments.find(
        (item) => item.name === "outline-case",
      )!;
      const data = JSON.parse(
        attachment.path
          ? await Bun.file(attachment.path).text()
          : Buffer.from(attachment.body!, "base64").toString(),
      );
      expect(data.source).toBe("stored");
      expect(data.subject.image).toBe("clawd-dede");
      expect(data.environment.chromium).toBeTruthy();
      expect(data.excess).toBeGreaterThan(0);
      expect(data.issues).toContainEqual({
        x: 0,
        y: 0,
        kind: "excess",
        alpha: 0,
        nearbyMaxAlpha: 0,
      });
      expect(data.issues.length).toBe(data.uncovered + data.excess);
      for (const name of [
        "mask",
        "overlay",
        "input-0",
        "stored.ts",
        "generated.ts",
        "style.css",
        "generator.ts",
      ])
        expect(
          failed.attachments.some((item) => item.name === name),
          name,
        ).toBe(true);
      for (const name of ["mask", "overlay"]) {
        const png = failed.attachments.find((item) => item.name === name)!;
        const bytes = png.path
          ? Buffer.from(await Bun.file(png.path).arrayBuffer())
          : Buffer.from(png.body!, "base64");
        expect([...bytes.subarray(0, 8)]).toEqual([
          137, 80, 78, 71, 13, 10, 26, 10,
        ]);
        expect([bytes.readUInt32BE(16), bytes.readUInt32BE(20)]).toEqual([
          160, 160,
        ]);
      }
    });
    succeeded = true;
  } finally {
    if (succeeded) await rm(artifacts, { recursive: true, force: true });
    else console.error(`Diagnostic verification artifacts: ${artifacts}`);
  }
}, 30_000);
