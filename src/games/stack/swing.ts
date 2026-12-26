export class Swing {
  target = 200;
  pivot = 200;
  pivotVelocity = 0;
  angle = 0;
  angularVelocity = 0;
  readonly length = 48;
  step(seconds: number) {
    const before = this.pivotVelocity;
    const acceleration =
      75 * (this.target - this.pivot) - 16 * this.pivotVelocity;
    this.pivotVelocity += acceleration * seconds;
    this.pivot += this.pivotVelocity * seconds;
    const drive = (this.pivotVelocity - before) / seconds;
    this.angularVelocity +=
      ((-700 / this.length) * Math.sin(this.angle) -
        ((0.3 * drive) / this.length) * Math.cos(this.angle) -
        1.8 * this.angularVelocity) *
      seconds;
    this.angle += this.angularVelocity * seconds;
    if (Math.abs(this.angle) > 0.28) {
      this.angle = Math.sign(this.angle) * 0.28;
      this.angularVelocity = 0;
    }
  }
  get x() {
    return this.pivot + this.length * Math.sin(this.angle);
  }
  get y() {
    return this.length * Math.cos(this.angle);
  }
  get vx() {
    return (
      this.pivotVelocity +
      this.length * Math.cos(this.angle) * this.angularVelocity
    );
  }
  get vy() {
    return -this.length * Math.sin(this.angle) * this.angularVelocity;
  }
}
