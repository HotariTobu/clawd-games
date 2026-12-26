export class Memory {
  readonly cards: readonly string[];
  open: number[] = [];
  matched = new Set<number>();
  turns = 0;
  constructor(cards: readonly string[]) {
    this.cards = cards;
  }
  flip(index: number): "ignored" | "first" | "match" | "miss" {
    if (
      index < 0 ||
      index >= this.cards.length ||
      this.open.length >= 2 ||
      this.open.includes(index) ||
      this.matched.has(index)
    )
      return "ignored";
    this.open.push(index);
    if (this.open.length < 2) return "first";
    this.turns++;
    if (this.cards[this.open[0]] === this.cards[this.open[1]]) {
      this.open.forEach((i) => this.matched.add(i));
      this.open = [];
      return "match";
    }
    return "miss";
  }
  close() {
    this.open = [];
  }
  get complete() {
    return this.matched.size === this.cards.length;
  }
}
