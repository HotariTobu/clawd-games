type Point = { x: number; y: number };

// A stroke is an outward sweep followed by a return, not accumulated pointer jitter.
export class StrokeGesture {
  private axis: Point | undefined;
  private furthest = 0;
  private distance = 0;
  private previous: Point;
  constructor(
    private start: Point,
    private began: number,
    private excursion: number,
  ) {
    this.previous = start;
  }
  move(point: Point, now: number): boolean | undefined {
    this.distance += Math.hypot(
      point.x - this.previous.x,
      point.y - this.previous.y,
    );
    this.previous = point;
    const dx = point.x - this.start.x,
      dy = point.y - this.start.y;
    const length = Math.hypot(dx, dy);
    if (!this.axis && length >= this.excursion)
      this.axis = { x: dx / length, y: dy / length };
    if (!this.axis) return;
    const projection = dx * this.axis.x + dy * this.axis.y;
    this.furthest = Math.max(this.furthest, projection);
    if (this.furthest - projection < this.excursion) return;
    const duration = Math.max(1, now - this.began);
    const gentle = duration >= 260 && this.distance / duration < 0.8;
    this.start = point;
    this.previous = point;
    this.began = now;
    this.axis = undefined;
    this.furthest = this.distance = 0;
    return gentle;
  }
}
