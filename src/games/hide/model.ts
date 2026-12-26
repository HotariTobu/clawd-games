import { hideCharacters, variationBag } from "../../shared/variations";
export class Hide {
  round = 1;
  readonly rounds = 6;
  order = [0, 1, 2];
  target = 0;
  mistakes = 0;
  phase: "idle" | "peek" | "shuffle" | "guess" | "found" | "miss" | "complete" =
    "idle";
  private random: () => number;
  private friends: string[];
  get image() {
    return this.friends[this.round - 1];
  }
  constructor(random = Math.random) {
    this.random = random;
    const draw = variationBag(hideCharacters, random);
    this.friends = Array.from({ length: this.rounds }, () => draw());
  }
  begin() {
    this.order = Array.from({ length: this.round < 3 ? 3 : 4 }, (_, i) => i);
    this.target = Math.floor(this.random() * this.order.length);
    this.phase = "peek";
  }
  swap(): [number, number] {
    const a = Math.floor(this.random() * this.order.length);
    const b =
      (a + 1 + Math.floor(this.random() * (this.order.length - 1))) %
      this.order.length;
    [this.order[a], this.order[b]] = [this.order[b], this.order[a]];
    return [a, b];
  }
  guess(box: number) {
    if (this.phase !== "guess") return false;
    if (box === this.target) {
      this.phase = "found";
      return true;
    }
    this.mistakes++;
    this.phase = "miss";
    return false;
  }
  next() {
    if (this.phase === "found") {
      if (this.round === this.rounds) {
        this.phase = "complete";
        return;
      }
      this.round++;
    }
    this.begin();
  }
}
