export type Size = { width: number; height: number };
export type Rect = { x: number; y: number; width: number; height: number };
export type Layout = {
  cell: number;
  room: Rect;
  tray: Rect;
  pieces: Rect[];
  slots: Rect[];
};

// Every piece keeps a home with room for both orientations and its rotation handle.
export function arrange(
  width: number,
  height: number,
  room: Size,
  pieces: readonly (Size | null)[],
): Layout {
  const margin = 8,
    gap = 10,
    handle = 44;
  const sides = pieces.map((piece) =>
    piece ? Math.max(piece.width, piece.height) : 0,
  );
  function pack(indices: number[], zone: Rect, cell: number): Rect[] | null {
    const result: Rect[] = [];
    let x = zone.x,
      y = zone.y,
      row = 0;
    for (const i of indices) {
      const side = sides[i] * cell;
      if (x > zone.x && x + side > zone.x + zone.width) {
        x = zone.x;
        y += row + gap;
        row = 0;
      }
      if (side > zone.width || y + side + handle > zone.y + zone.height)
        return null;
      result.push({ x, y, width: side, height: side + handle });
      x += side + gap;
      row = Math.max(row, side + handle);
    }
    return result;
  }
  for (let cell = 68; cell >= 1; cell--) {
    const rw = room.width * cell,
      rh = room.height * cell;
    if (rw > width - margin * 2 || rh > height - margin * 2) continue;
    const center = {
      x: (width - rw) / 2,
      y: (height - rh) / 2,
      width: rw,
      height: rh,
    };
    const zones: Rect[] =
      width > height * 1.25
        ? [
            {
              x: margin,
              y: margin,
              width: center.x - gap - margin,
              height: height - margin * 2,
            },
            {
              x: center.x + rw + gap,
              y: margin,
              width: center.x - gap - margin,
              height: height - margin * 2,
            },
          ]
        : [
            {
              x: margin,
              y: margin,
              width: width - margin * 2,
              height: center.y - gap - margin,
            },
            {
              x: margin,
              y: center.y + rh + gap,
              width: width - margin * 2,
              height: center.y - gap - margin,
            },
          ];
    for (let mask = 1; mask < 2 ** pieces.length - 1; mask++) {
      const groups = [0, 1].map((group) =>
        sides.flatMap((side, i) =>
          side && Number(!!(mask & (1 << i))) === group ? [i] : [],
        ),
      );
      const packed = groups.map((indices, i) => pack(indices, zones[i], cell));
      if (packed.some((value) => !value)) continue;
      const slots: Rect[] = pieces.map(() => ({
        x: 0,
        y: 0,
        width: 0,
        height: 0,
      }));
      groups.forEach((indices, group) =>
        indices.forEach((index, j) => (slots[index] = packed[group]![j])),
      );
      return {
        cell,
        room: center,
        tray: { x: 0, y: 0, width, height },
        slots,
        pieces: pieces.map((piece, i) => {
          const w = (piece?.width ?? 0) * cell,
            h = (piece?.height ?? 0) * cell;
          return {
            x: slots[i].x + (slots[i].width - w) / 2,
            y: slots[i].y + (slots[i].height - handle - h) / 2,
            width: w,
            height: h,
          };
        }),
      };
    }
  }
  throw new Error("Viewport too small for room");
}

export function dropCell(
  pointer: { x: number; y: number },
  grab: { x: number; y: number },
  room: Rect,
  cell: number,
) {
  return {
    x: Math.round((pointer.x - grab.x - room.x) / cell),
    y: Math.round((pointer.y - grab.y - room.y) / cell),
  };
}
