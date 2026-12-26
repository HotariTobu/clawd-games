import { variationBag } from "../../shared/variations";
export type Piece = { width: number; height: number; image: string };
export type Placement = { x: number; y: number; rotated: boolean };
export type Room = { width: number; height: number; pieces: readonly Piece[] };
export const rooms: readonly Room[] = [
  {
    width: 4,
    height: 3,
    pieces: [
      { width: 1, height: 3, image: "clawd-dede" },
      { width: 3, height: 1, image: "clawd-gunyari" },
      { width: 2, height: 2, image: "clawd" },
      { width: 1, height: 2, image: "clawd-de" },
    ],
  },
  {
    width: 5,
    height: 4,
    pieces: [
      { width: 1, height: 4, image: "clawd-dede" },
      { width: 2, height: 2, image: "clawd-cat" },
      { width: 2, height: 2, image: "clawd-panda" },
      { width: 3, height: 2, image: "clawd-gunyari" },
      { width: 1, height: 2, image: "clawd-rabbit" },
    ],
  },
  {
    width: 5,
    height: 5,
    pieces: [
      { width: 1, height: 4, image: "clawd-dede" },
      { width: 2, height: 2, image: "clawd-cat" },
      { width: 2, height: 2, image: "clawd-panda" },
      { width: 3, height: 2, image: "clawd-gunyari" },
      { width: 1, height: 2, image: "clawd-rabbit" },
      { width: 5, height: 1, image: "clawd-noyounamono" },
    ],
  },
];
// Splitting a filled room guarantees a complete packing without rejecting unsolvable random sets.
export function generatedRooms(random = Math.random): readonly Room[] {
  const square = variationBag(
    [
      "clawd",
      "clawd-cat",
      "clawd-panda",
      "clawd-kokoshnik",
      "clawd-in-the-mirror-room",
      "clawd-squished",
    ],
    random,
  );
  const wide = variationBag(
    ["clawd-gunyari", "clawd-limited", "clawd-chained", "clawd-guriguri"],
    random,
  );
  return [
    [4, 3, 4],
    [5, 4, 5],
    [5, 5, 6],
  ].map(([width, height, count]) => {
    const rectangles = [{ width, height }];
    while (rectangles.length < count) {
      const candidates = rectangles
        .map((r, i) => ({ ...r, i }))
        .filter((r) => r.width > 1 || r.height > 1);
      candidates.sort((a, b) => b.width * b.height - a.width * a.height);
      const selected =
        candidates[Math.floor(random() * Math.min(3, candidates.length))];
      const vertical =
        selected.width > 1 && (selected.height === 1 || random() < 0.5);
      const extent = vertical ? selected.width : selected.height;
      const cut = 1 + Math.floor(random() * (extent - 1));
      rectangles.splice(
        selected.i,
        1,
        vertical
          ? { width: cut, height: selected.height }
          : { width: selected.width, height: cut },
        vertical
          ? { width: selected.width - cut, height: selected.height }
          : { width: selected.width, height: selected.height - cut },
      );
    }
    const pieces = rectangles.map(({ width, height }) => ({
      width,
      height,
      image:
        width === height
          ? square()
          : width > height
            ? wide()
            : height / width > 2
              ? "clawd-dede"
              : "clawd-de",
    }));
    for (let i = pieces.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [pieces[i], pieces[j]] = [pieces[j], pieces[i]];
    }
    return { width, height, pieces };
  });
}
export class Moving {
  placements: (Placement | null)[];
  rotations: boolean[];
  constructor(
    readonly room: Room,
    random = Math.random,
  ) {
    this.placements = room.pieces.map(() => null);
    this.rotations = room.pieces.map(() => random() < 0.5);
  }
  dimensions(index: number) {
    const piece = this.room.pieces[index];
    return this.rotations[index]
      ? { width: piece.height, height: piece.width }
      : { width: piece.width, height: piece.height };
  }
  conflicts(index: number, x: number, y: number) {
    const size = this.dimensions(index);
    const conflicts: { x: number; y: number }[] = [];
    for (let dy = 0; dy < size.height; dy++)
      for (let dx = 0; dx < size.width; dx++) {
        const cx = x + dx,
          cy = y + dy;
        const outside =
          cx < 0 || cy < 0 || cx >= this.room.width || cy >= this.room.height;
        const occupied = this.placements.some((other, i) => {
          if (i === index || !other) return false;
          const piece = this.room.pieces[i];
          const w = other.rotated ? piece.height : piece.width;
          const h = other.rotated ? piece.width : piece.height;
          return (
            cx >= other.x &&
            cx < other.x + w &&
            cy >= other.y &&
            cy < other.y + h
          );
        });
        if (outside || occupied) conflicts.push({ x: cx, y: cy });
      }
    return conflicts;
  }
  canPlace(index: number, x: number, y: number) {
    return (
      Number.isInteger(x) &&
      Number.isInteger(y) &&
      this.conflicts(index, x, y).length === 0
    );
  }
  place(index: number, x: number, y: number) {
    if (!this.canPlace(index, x, y)) return false;
    this.placements[index] = { x, y, rotated: this.rotations[index] };
    return true;
  }
  rotate(index: number) {
    const previous = this.placements[index];
    this.rotations[index] = !this.rotations[index];
    this.placements[index] = null;
    if (previous) this.place(index, previous.x, previous.y);
  }
  remove(index: number) {
    this.placements[index] = null;
  }
  get complete() {
    return this.placements.every(Boolean);
  }

  // Search the remaining rectangles against fixed occupied cells. No UI state is mutated.
  solve(): Placement[] | null {
    const { width, height, pieces } = this.room;
    const occupied = Array<boolean>(width * height).fill(false);
    const solution = this.placements.map((p) => (p ? { ...p } : null));
    for (const [index, placement] of this.placements.entries()) {
      if (!placement) continue;
      const piece = pieces[index];
      const w = placement.rotated ? piece.height : piece.width;
      const h = placement.rotated ? piece.width : piece.height;
      for (let dy = 0; dy < h; dy++)
        for (let dx = 0; dx < w; dx++) {
          const x = placement.x + dx,
            y = placement.y + dy;
          if (
            x < 0 ||
            y < 0 ||
            x >= width ||
            y >= height ||
            occupied[y * width + x]
          )
            return null;
          occupied[y * width + x] = true;
        }
    }
    const remaining = pieces
      .map((_, i) => i)
      .filter((i) => !solution[i])
      .sort(
        (a, b) =>
          pieces[b].width * pieces[b].height -
          pieces[a].width * pieces[a].height,
      );
    const failed = new Set<string>();
    function search(depth: number): boolean {
      if (depth === remaining.length) return occupied.every(Boolean);
      const key = `${depth}:${occupied.map((v) => (v ? "1" : "0")).join("")}`;
      if (failed.has(key)) return false;
      const index = remaining[depth],
        piece = pieces[index];
      for (const rotated of piece.width === piece.height
        ? [false]
        : [false, true]) {
        const w = rotated ? piece.height : piece.width,
          h = rotated ? piece.width : piece.height;
        for (let y = 0; y <= height - h; y++)
          for (let x = 0; x <= width - w; x++) {
            const cells: number[] = [];
            for (let dy = 0; dy < h; dy++)
              for (let dx = 0; dx < w; dx++)
                cells.push((y + dy) * width + x + dx);
            if (cells.some((cell) => occupied[cell])) continue;
            cells.forEach((cell) => (occupied[cell] = true));
            solution[index] = { x, y, rotated };
            if (search(depth + 1)) return true;
            cells.forEach((cell) => (occupied[cell] = false));
            solution[index] = null;
          }
      }
      failed.add(key);
      return false;
    }
    return search(0) ? (solution as Placement[]) : null;
  }
}
