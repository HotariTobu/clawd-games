export async function runBun(
  args: string[],
  options: {
    cwd: string;
    env?: Record<string, string | undefined>;
    timeoutMs?: number;
  },
) {
  const command = [process.env.CLAWD_BUN ?? process.execPath, ...args];
  const child = Bun.spawn(command, {
    cwd: options.cwd,
    env: { ...process.env, ...options.env },
    stdout: "inherit",
    stderr: "inherit",
    timeout: options.timeoutMs ?? 25_000,
  });
  try {
    const code = await child.exited;
    if (code !== 0)
      throw new Error(
        `Command failed: ${JSON.stringify(command)}; cwd=${options.cwd}; exit=${code}; signal=${child.signalCode}`,
      );
  } finally {
    child.kill();
    await child.exited;
  }
}
