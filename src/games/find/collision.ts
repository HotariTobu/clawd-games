export type Box = readonly [
  left: number,
  top: number,
  right: number,
  bottom: number,
];
export type Silhouette = readonly Box[];
export type Body = {
  x: number;
  y: number;
  size: number;
  silhouette?: Silhouette;
  mirrored?: boolean;
};
const square: Silhouette = [[0, 0, 1, 1]];

export function collisionBoxes(body: Body): Box[] {
  const left = body.x - body.size / 2,
    top = body.y - body.size / 2;
  return (body.silhouette ?? square).map(([x1, y1, x2, y2]) => [
    left + (body.mirrored ? 1 - x2 : x1) * body.size,
    top + y1 * body.size,
    left + (body.mirrored ? 1 - x1 : x2) * body.size,
    top + y2 * body.size,
  ]);
}

export function collides(a: Body, b: Body, gap = 2): boolean {
  if (
    Math.abs(a.x - b.x) > (a.size + b.size) * 0.65 + gap ||
    Math.abs(a.y - b.y) > (a.size + b.size) * 0.65 + gap
  )
    return false;
  const boxes = collisionBoxes(b);
  return collisionBoxes(a).some(([left, top, right, bottom]) =>
    boxes.some(
      ([l, t, r, d]) =>
        left < r + gap && right + gap > l && top < d + gap && bottom + gap > t,
    ),
  );
}
