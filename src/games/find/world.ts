import { collides, type Silhouette } from "./collision";
export type ResidentShape = { silhouette: Silhouette; mirrored: boolean };
export type Resident = {
  x: number;
  y: number;
  size: number;
  silhouette?: Silhouette;
  mirrored?: boolean;
  goalX: number;
  goalY: number;
  speed: number;
  pause: number;
  walking: boolean;
  phase: number;
};

export class Meadow {
  residents: Resident[] = [];
  constructor(
    readonly width: number,
    readonly height: number,
    count: number,
    private random = Math.random,
    shapes: readonly ResidentShape[] = [],
  ) {
    // Collision shapes include ears, ornaments and every animation pose.
    const columns = Math.ceil(Math.sqrt((count * width) / height));
    const rows = Math.ceil(count / columns);
    const initial = Math.min(
      100,
      (width - 12) / (columns + 0.6),
      (height - 12) / (rows + 0.6),
    );
    for (let pass = 0; pass < 12; pass++) {
      this.residents = [];
      const base = initial * 0.92 ** pass;
      for (let i = 0; i < count; i++) {
        const size = base * (0.82 + random() * 0.18);
        let best: { x: number; y: number; clearance: number } | undefined;
        for (let attempt = 0; attempt < 350; attempt++) {
          const x = size / 2 + 5 + random() * Math.max(0, width - size - 10);
          const y = size / 2 + 5 + random() * Math.max(0, height - size - 10);
          if (
            this.residents.some((other) =>
              collides({ x, y, size, ...shapes[i] }, other, 4),
            )
          )
            continue;
          const clearance = Math.min(
            ...this.residents.map((other) =>
              Math.hypot(x - other.x, y - other.y),
            ),
            width + height,
          );
          // A handful of random candidates leaves natural, uneven spacing.
          if (!best || clearance > best.clearance) best = { x, y, clearance };
          if (attempt > 12 && best) break;
        }
        if (!best) break;
        this.residents.push({
          ...shapes[i],
          x: best.x,
          y: best.y,
          size,
          goalX: best.x,
          goalY: best.y,
          speed: 9 + random() * 10,
          pause: random() * 3500,
          walking: false,
          phase: random() * 8000,
        });
      }
      if (this.residents.length === count) break;
    }
  }

  step(delta: number, resting: ReadonlySet<number>) {
    for (const [i, resident] of this.residents.entries()) {
      resident.walking = false;
      if (resting.has(i)) continue;
      resident.pause -= delta;
      if (resident.pause > 0) continue;
      if (
        Math.hypot(resident.goalX - resident.x, resident.goalY - resident.y) < 3
      ) {
        const neighbor =
          this.residents[Math.floor(this.random() * this.residents.length)];
        const angle = this.random() * Math.PI * 2;
        const radius =
          (neighbor.size + resident.size) / 2 + 14 + this.random() * 20;
        resident.goalX = Math.max(
          resident.size / 2 + 4,
          Math.min(
            this.width - resident.size / 2 - 4,
            neighbor.x + Math.cos(angle) * radius,
          ),
        );
        resident.goalY = Math.max(
          resident.size / 2 + 4,
          Math.min(
            this.height - resident.size / 2 - 4,
            neighbor.y + Math.sin(angle) * radius,
          ),
        );
        resident.pause = 700 + this.random() * 1800;
        continue;
      }
      const dx = resident.goalX - resident.x,
        dy = resident.goalY - resident.y;
      const length = Math.hypot(dx, dy);
      const travel = Math.min(length, (resident.speed * delta) / 1000);
      const x = resident.x + (dx / length) * travel;
      const y = resident.y + (dy / length) * travel;
      if (
        !this.residents.some(
          (other, j) => i !== j && collides({ ...resident, x, y }, other, 3),
        )
      ) {
        resident.x = x;
        resident.y = y;
        resident.walking = true;
      } else {
        resident.goalX = resident.x;
        resident.goalY = resident.y;
        resident.pause = 500 + this.random() * 1200;
      }
    }
  }
}
