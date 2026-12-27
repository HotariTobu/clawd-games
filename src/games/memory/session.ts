import { Memory } from "./model";
import { characters } from "../../shared/characters";
import { shuffled } from "../../shared/random";
import { variationBag } from "../../shared/variations";
export const pairCounts = [3, 4, 6] as const;
export class MemorySession {
  round = 0;
  completedTurns = 0;
  game!: Memory;
  private draw;
  constructor(private random = Math.random) {
    this.draw = variationBag(characters, random);
    this.deal();
  }
  get totalTurns() {
    return this.completedTurns + this.game.turns;
  }
  get complete() {
    return this.round === pairCounts.length - 1 && this.game.complete;
  }
  next() {
    if (!this.game.complete || this.round === pairCounts.length - 1)
      return false;
    this.completedTurns += this.game.turns;
    this.round++;
    this.deal();
    return true;
  }
  private deal() {
    const selected = new Set<string>();
    while (selected.size < pairCounts[this.round])
      selected.add(this.draw().image);
    this.game = new Memory(shuffled([...selected, ...selected], this.random));
  }
}
