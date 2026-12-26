export type Block = { x: number; width: number; height: number };
export function supported(tower: readonly Block[]): boolean {
  for (let i = 0; i < tower.length - 1; i++) {
    const base = tower[i],
      next = tower[i + 1];
    const left = Math.max(base.x - base.width / 2, next.x - next.width / 2);
    const right = Math.min(base.x + base.width / 2, next.x + next.width / 2);
    if (left >= right) return false;
    let mass = 0,
      moment = 0;
    for (let j = i + 1; j < tower.length; j++) {
      const weight = tower[j].width * tower[j].height;
      mass += weight;
      moment += tower[j].x * weight;
    }
    const center = moment / mass;
    if (center < left || center > right) return false;
  }
  return true;
}
