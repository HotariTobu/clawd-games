import { expect, test } from "bun:test";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { runBun } from "./helpers/process";
import { projectPath } from "../scripts/lib/paths";

test("ブラウザ検証は失敗した段階・環境・画面・HTML・トレースを保存して失敗を返す", async () => {
  const root = await mkdtemp(join(tmpdir(), "clawd-browser-diagnostics-test-"));
  try {
    await runBun(
      [
        "-e",
        `
      import assert from "node:assert/strict";
      import { readdir } from "node:fs/promises";
      import { join } from "node:path";
      const { runScenario } = await import(${JSON.stringify(projectPath("tests/browser/harness.ts"))});
      const root = process.env.ARTIFACT_DIR;
      const messages = [];
      const log = console.log, error = console.error;
      console.log = (...args) => messages.push(args.join(" "));
      console.error = (...args) => messages.push(args.join(" "));
      try {
      await assert.rejects(runScenario("diagnostic fixture", async ({ context, step }) => {
        const page = await (await context()).newPage();
        await page.setContent('<body data-cycle="playing"><button id="target">test</button></body>');
        step("fixture: before assertion");
        throw new Error("intentional diagnostic failure");
      }), /intentional diagnostic failure/);
      } finally { console.log = log; console.error = error; }
      assert(messages.some(message => message.includes("[scenario] FAIL diagnostic fixture")));
      assert(messages.some(message => message.includes("fixture: before assertion")));
      const [directory] = await readdir(root);
      const files = await readdir(join(root, directory));
      for (const file of ["failure.json", "failure-0-0.png", "failure-0-0.html", "failure-0-0.json", "trace-0.zip"])
        assert(files.includes(file), file);
      const failure = await Bun.file(join(root, directory, "failure.json")).json();
      assert.equal(failure.scenario, "diagnostic fixture");
      assert.equal(failure.steps.at(-1).name, "fixture: before assertion");
      assert(failure.environment.chromium);
      assert.equal(failure.error.message, "intentional diagnostic failure");
    `,
      ],
      {
        cwd: import.meta.dir,
        env: { ARTIFACT_DIR: root },
        label: "browser failure diagnostics fixture",
      },
    );
  } finally {
    await rm(root, { recursive: true, force: true });
  }
}, 30_000);

test("子プロセスは標準出力・標準エラーを残し、異常終了にコマンドと終了状態を添える", async () => {
  const messages: string[] = [];
  const log = console.log,
    error = console.error;
  console.log = (...args) => {
    messages.push(args.join(" "));
  };
  console.error = (...args) => {
    messages.push(args.join(" "));
  };
  try {
    await expect(
      runBun(
        [
          "-e",
          'console.log("fixture stdout"); console.error("fixture stderr"); process.exit(7)',
        ],
        {
          cwd: import.meta.dir,
          label: "process diagnostics fixture",
        },
      ),
    ).rejects.toThrow("exit=7");
  } finally {
    console.log = log;
    console.error = error;
  }
  expect(messages.some((message) => message.includes("fixture stdout"))).toBe(
    true,
  );
  expect(messages.some((message) => message.includes("fixture stderr"))).toBe(
    true,
  );
  expect(
    messages.some(
      (message) =>
        message.includes("START process diagnostics fixture") &&
        message.includes(`cwd=${import.meta.dir}`),
    ),
  ).toBe(true);
  expect(messages.some((message) => message.includes("PASS"))).toBe(false);
});
