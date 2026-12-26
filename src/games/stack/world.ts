import { outlines } from "./outlines";
import Matter from "matter-js";
import { type Shape } from "./shapes";
export { shapes, type Shape } from "./shapes";
const { Engine, Bodies, Body, Composite } = Matter;

export class StackWorld {
  readonly engine = Engine.create({ enableSleeping: true });
  readonly blocks: {
    body: Matter.Body;
    shape: Shape;
    spriteOffset: { x: number; y: number };
    stacked: boolean;
  }[] = [];
  fallen = 0;
  constructor() {
    this.engine.gravity.y = 1;
    Composite.add(
      this.engine.world,
      Bodies.rectangle(200, 18, 270, 36, { isStatic: true, friction: 0.85 }),
    );
  }
  drop(
    shape: Shape,
    x: number,
    y: number,
    motion = { vx: 0, vy: 0, angle: 0, angularVelocity: 0 },
  ) {
    const options = {
      friction: 0.65,
      frictionStatic: 0.9,
      restitution: 0.03,
      density: 0.002,
      sleepThreshold: 45,
    };
    const parts = outlines[shape.image].map(([l, t, r, b]) =>
      Bodies.rectangle(
        x + ((l + r) / 2 - 0.5) * shape.width,
        y + ((t + b) / 2 - 0.5) * shape.height,
        (r - l) * shape.width,
        (b - t) * shape.height,
        options,
      ),
    );
    const body = Body.create({ ...options, parts });
    const spriteOffset = { x: x - body.position.x, y: y - body.position.y };
    Body.setAngle(body, motion.angle);
    Body.setVelocity(body, { x: motion.vx / 60, y: motion.vy / 60 });
    Body.setAngularVelocity(body, motion.angularVelocity / 60);
    this.blocks.push({ body, shape, spriteOffset, stacked: false });
    Composite.add(this.engine.world, body);
    return body;
  }
  step() {
    Engine.update(this.engine, 1000 / 60);
    for (let i = this.blocks.length - 1; i >= 0; i--) {
      const { body } = this.blocks[i];
      if (
        body.bounds.min.y <= 55 &&
        body.position.x >= -100 &&
        body.position.x <= 500
      )
        continue;
      Composite.remove(this.engine.world, body);
      this.blocks.splice(i, 1);
      this.fallen++;
    }
  }
  markStacked() {
    this.blocks.forEach((block) => {
      block.stacked = true;
    });
  }
  get stacked() {
    return this.blocks.filter((block) => block.stacked).length;
  }
  get settled() {
    return this.blocks.every(
      ({ body }) => body.speed < 0.22 && body.angularSpeed < 0.01,
    );
  }
  get top() {
    return Math.min(
      0,
      ...this.blocks
        .filter((block) => block.stacked)
        .map(({ body }) => body.bounds.min.y),
    );
  }
  dispose() {
    Composite.clear(this.engine.world, false);
    Engine.clear(this.engine);
  }
}
