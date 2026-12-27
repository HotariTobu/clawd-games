import { environment } from "./diagnostics";

export async function runBun(
  args: string[],
  options: {
    cwd: string;
    env?: Record<string, string | undefined>;
    label?: string;
  },
) {
  const command =
    options.label ??
    [process.execPath, ...args.map((arg) => JSON.stringify(arg))].join(" ");
  const started = performance.now();
  console.log(`[process] START ${command} cwd=${options.cwd}`);
  const child = Bun.spawn([process.execPath, ...args], {
    cwd: options.cwd,
    env: { ...process.env, ...options.env },
    stdout: "pipe",
    stderr: "pipe",
    timeout: 25_000,
  });
  try {
    const [output, error, code] = await Promise.all([
      new Response(child.stdout).text(),
      new Response(child.stderr).text(),
      child.exited,
    ]);
    if (output.trim())
      console.log(`[process] stdout ${command}\n${output.trimEnd()}`);
    if (error.trim())
      console.error(`[process] stderr ${command}\n${error.trimEnd()}`);
    const elapsed = Math.round(performance.now() - started);
    if (code !== 0)
      throw new Error(
        `[process] FAIL ${command} cwd=${options.cwd} exit=${code} signal=${child.signalCode} elapsed=${elapsed}ms\nEnvironment: ${JSON.stringify(environment())}`,
      );
    console.log(`[process] PASS ${command} (${elapsed}ms)`);
  } finally {
    child.kill();
    await child.exited;
  }
}
