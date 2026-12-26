export type Point = { x: number; y: number };
export type Cushion = { x: number; y: number; width: number };
export const origin: Point = { x: 0.19, y: 0.69 };
export const gravity = 0.82;
export function velocity(pull: Point): Point {
  const length = Math.hypot(pull.x, pull.y);
  const scale = length > 0.19 ? 0.19 / length : 1;
  return { x: -pull.x * scale * 4.8, y: -pull.y * scale * 4.8 };
}
export function launchPoint(pull: Point): Point {
  const length = Math.hypot(pull.x, pull.y),
    scale = length > 0.19 ? 0.19 / length : 1;
  return { x: origin.x + pull.x * scale, y: origin.y + pull.y * scale };
}
export function trajectory(v: Point, seconds: number, start = origin): Point {
  return {
    x: start.x + v.x * seconds,
    y: start.y + v.y * seconds + (gravity * seconds ** 2) / 2,
  };
}
// Every center is reached after one second by a pull shorter than the .19 limit,
// on the descending part of the same trajectory used during play.
export function generatedCushions(random = Math.random): readonly Cushion[] {
  return Array.from({ length: 5 }, (_, level) => {
    const x = 0.48 + random() * 0.3;
    // Account for the release point moving with the hand, not just launch velocity.
    const minimumY = Math.max(
      0.46,
      origin.y +
        gravity / 2 -
        Math.sqrt((0.19 * 3.8) ** 2 - (x - origin.x) ** 2),
    );
    return {
      x,
      y: minimumY + random() * (0.8 - minimumY),
      width: 0.24 - level * 0.02 + random() * 0.025,
    };
  });
}
export function landed(previous: Point, current: Point, cushion: Cushion) {
  if (
    current.y <= previous.y ||
    previous.y > cushion.y ||
    current.y < cushion.y
  )
    return false;
  const ratio = (cushion.y - previous.y) / (current.y - previous.y);
  const x = previous.x + (current.x - previous.x) * ratio;
  return Math.abs(x - cushion.x) <= cushion.width / 2 - 0.02;
}
