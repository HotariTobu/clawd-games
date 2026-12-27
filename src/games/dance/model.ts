export type Direction = "left" | "up" | "right";
export type Phase =
  "idle" | "watch" | "input" | "success" | "retry" | "complete";

export class Dance {
  phase: Phase = "idle";
  sequence: Direction[] = [];
  entered = 0;
  round = 0;
  mistakes = 0;
  reviews = 0;
  readonly rounds = 6;
  readonly beat = 850;
  private began = 0;
  constructor(private random = Math.random) {}

  private newSequence() {
    const directions: Direction[] = ["left", "right", "up"];
    const previous = this.sequence;
    this.sequence = Array.from(
      { length: this.round + 1 },
      () => directions[Math.floor(this.random() * directions.length)],
    );
    // A fresh round must not be the previous routine with just one extra move.
    if (
      previous.length &&
      previous.every((direction, i) => direction === this.sequence[i])
    ) {
      const index = Math.floor(this.random() * previous.length);
      const direction = directions.indexOf(this.sequence[index]);
      this.sequence[index] =
        directions[
          (direction + 1 + Math.floor(this.random() * 2)) % directions.length
        ];
    }
  }
  start(now: number) {
    this.mistakes = this.reviews = 0;
    this.round = 1;
    this.sequence = [];
    this.newSequence();
    this.watch(now);
  }
  private watch(now: number) {
    this.phase = "watch";
    this.entered = 0;
    this.began = now;
  }
  replay(now: number) {
    if (this.phase !== "input") return;
    this.reviews++;
    this.watch(now);
  }
  hit(
    direction: Direction,
    now: number,
  ): "ignored" | "correct" | "wrong" | "matched" {
    if (this.phase !== "input") return "ignored";
    if (direction !== this.sequence[this.entered]) {
      this.mistakes++;
      this.phase = "retry";
      this.began = now;
      return "wrong";
    }
    this.entered++;
    if (this.entered === this.sequence.length) {
      this.phase = "success";
      this.began = now;
      return "matched";
    }
    return "correct";
  }
  tick(now: number) {
    if (this.phase === "retry" && now - this.began >= 900) this.watch(now);
    else if (
      this.phase === "watch" &&
      now - this.began >= 600 + this.sequence.length * this.beat
    ) {
      this.phase = "input";
      this.entered = 0;
    } else if (this.phase === "success" && now - this.began >= 750) {
      if (this.round === this.rounds) this.phase = "complete";
      else {
        this.round++;
        this.newSequence();
        this.watch(now);
      }
    }
  }
  cue(now: number): { direction: Direction; index: number } | null {
    if (this.phase !== "watch") return null;
    const elapsed = now - this.began - 600;
    if (elapsed < 0 || elapsed % this.beat >= 550) return null;
    const index = Math.floor(elapsed / this.beat);
    return index < this.sequence.length
      ? { direction: this.sequence[index], index }
      : null;
  }
}
