export type GameResult = { title: string; detail: string };
export type CyclePhase = "ready" | "playing" | "result";
export type CycleActions = {
  reset(): void;
  start?(): void;
  stop?(): void;
};

export class GameCycle {
  private current: CyclePhase = "ready";
  get phase(): CyclePhase {
    return this.current;
  }
  private pending = new Set<() => void>();

  constructor(
    private actions: CycleActions,
    private changed: (phase: CyclePhase, result?: GameResult) => void,
  ) {}

  restart() {
    this.current = "ready";
    this.cancelPending();
    this.actions.stop?.();
    this.actions.reset();
    this.changed("ready");
  }

  begin() {
    if (this.phase !== "ready") return;
    this.current = "playing";
    this.changed("playing");
    this.actions.start?.();
  }

  replay() {
    if (this.phase !== "result") return;
    this.restart();
    this.begin();
  }

  finish(result: GameResult) {
    if (this.phase !== "playing") return;
    this.current = "result";
    this.cancelPending();
    this.actions.stop?.();
    this.changed("result", result);
  }

  after(milliseconds: number, action: () => void): () => void {
    if (this.phase !== "playing") return () => {};
    const cancel = () => {
      clearTimeout(timer);
      this.pending.delete(cancel);
    };
    const timer = setTimeout(() => {
      this.pending.delete(cancel);
      if (this.current === "playing") action();
    }, milliseconds);
    this.pending.add(cancel);
    return cancel;
  }

  private cancelPending() {
    for (const cancel of this.pending) cancel();
  }
}
