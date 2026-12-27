import { mountGame } from "../../shared/ui";
import { asset } from "../../shared/assets";
import { StackWorld } from "./world";
import { shapes, stackPieces, type Shape } from "./shapes";
import "./style.css";
import { Swing } from "./swing";
const ui = mountGame("stack");
ui.board.classList.add("stack-board");
ui.controls.innerHTML = "";
const images = new Map<string, HTMLImageElement>();
let drawShape = stackPieces();
let world = new StackWorld(),
  upcoming: Shape,
  current: Shape;
let active: HTMLButtonElement,
  cord: HTMLElement,
  platform: HTMLElement,
  nextImage: HTMLCanvasElement;
let sprites = new Map<number, HTMLCanvasElement>();
let swing = new Swing();
let camera = 0,
  scale = 1,
  ground = 0,
  state: "aim" | "fall" = "aim";
let pointer: { id: number; offset: number } | null = null;
let previous = 0,
  accumulator = 0,
  settling = 0,
  stable = 0;
function sprite(shape: Shape) {
  const canvas = document.createElement("canvas"),
    [left, top, right, bottom] = shape.crop;
  canvas.width = right - left;
  canvas.height = bottom - top;
  const context = canvas.getContext("2d")!;
  if (shape.mirrored) {
    context.translate(canvas.width, 0);
    context.scale(-1, 1);
  }
  context.drawImage(
    images.get(shape.image)!,
    left,
    top,
    canvas.width,
    canvas.height,
    0,
    0,
    canvas.width,
    canvas.height,
  );
  return canvas;
}
function render() {
  scale = ui.board.clientWidth / 400;
  ground = ui.board.clientHeight - 28;
  platform.style.left = `${65 * scale}px`;
  platform.style.top = `${ground + camera * scale}px`;
  platform.style.width = `${270 * scale}px`;
  const remaining = new Set(world.blocks.map((block) => block.body.id));
  for (const [id, node] of sprites)
    if (!remaining.has(id)) {
      node.remove();
      sprites.delete(id);
    }
  world.blocks.forEach(({ body, shape, spriteOffset }) => {
    const node = sprites.get(body.id)!;
    node.style.width = `${shape.width * scale}px`;
    node.style.height = `${shape.height * scale}px`;
    const cos = Math.cos(body.angle),
      sin = Math.sin(body.angle);
    const x = body.position.x + spriteOffset.x * cos - spriteOffset.y * sin;
    const y = body.position.y + spriteOffset.x * sin + spriteOffset.y * cos;
    node.style.left = `${x * scale}px`;
    node.style.top = `${ground + (y + camera) * scale}px`;
    node.style.transform = `translate(-50%,-50%) rotate(${body.angle}rad)`;
  });
  ui.focus.hidden(active, state !== "aim");
  active.style.width = `${current.width * scale}px`;
  active.style.height = `${current.height * scale}px`;
  const heldY = 12 + (current.height * scale) / 2 + swing.y * scale;
  active.style.left = `${swing.x * scale}px`;
  active.style.top = `${heldY}px`;
  active.style.transform = `translate(-50%,-50%) rotate(${-swing.angle}rad)`;
  cord.hidden = state !== "aim";
  cord.style.left = `${swing.pivot * scale}px`;
  cord.style.top = `${12 + (current.height * scale) / 2}px`;
  cord.style.height = `${swing.length * scale}px`;
  cord.style.transform = `rotate(${-swing.angle}rad)`;
  ui.status.textContent = `積んでいる：${world.stacked}体 · 落ちた：${world.fallen}体`;
}
function prepare() {
  active.dataset.image = current.image;
  active.replaceChildren(sprite(current));
  nextImage.replaceWith(
    (nextImage = Object.assign(sprite(upcoming), { className: "stack-next" })),
  );
  swing = new Swing();
  state = "aim";
  render();
}
function drop() {
  if (!ui.running || state !== "aim") return;
  const y =
    (12 + (current.height * scale) / 2 + swing.y * scale - ground) / scale -
    camera;
  const body = world.drop(current, swing.x, y, {
    vx: swing.vx,
    vy: swing.vy,
    angle: -swing.angle,
    angularVelocity: -swing.angularVelocity,
  });
  const canvas = sprite(current);
  canvas.className = "stack-piece";
  sprites.set(body.id, canvas);
  ui.board.append(canvas);
  state = "fall";
  settling = stable = 0;
  render();
}
function cancelInput() {
  const captured = pointer;
  pointer = null;
  if (!active) return;
  active.classList.remove("held");
  if (captured && active.hasPointerCapture(captured.id))
    active.releasePointerCapture(captured.id);
}
function reset() {
  world.dispose();
  world = new StackWorld();
  sprites = new Map();
  camera = settling = stable = accumulator = previous = 0;
  pointer = null;
  drawShape = stackPieces();
  current = drawShape();
  upcoming = drawShape();
  ui.focus.transition(ui.board, () => {
    ui.board.innerHTML =
      '<div class="stack-platform"></div><div class="stack-cord" aria-hidden="true"></div><button class="stack-held" aria-label="左右にドラッグして離すと落とす。矢印キーで移動、スペースで落とす"></button><span class="stack-next-wrap" aria-label="次のClawd"></span>';
  });
  platform = ui.board.querySelector<HTMLElement>(".stack-platform")!;
  cord = ui.board.querySelector<HTMLElement>(".stack-cord")!;
  active = ui.board.querySelector<HTMLButtonElement>(".stack-held")!;
  nextImage = sprite(upcoming);
  nextImage.className = "stack-next";
  ui.board.querySelector(".stack-next-wrap")!.append(nextImage);
  active.addEventListener("pointerdown", (event) => {
    if (!ui.running || state !== "aim" || pointer || event.button !== 0) return;
    event.preventDefault();
    pointer = {
      id: event.pointerId,
      offset:
        event.clientX -
        ui.board.getBoundingClientRect().left -
        swing.target * scale,
    };
    active.setPointerCapture(event.pointerId);
    active.classList.add("held");
  });
  active.addEventListener("pointermove", (event) => {
    if (event.pointerId !== pointer?.id) return;
    swing.target = Math.max(
      current.width / 2 + 30,
      Math.min(
        400 - current.width / 2 - 30,
        (event.clientX -
          ui.board.getBoundingClientRect().left -
          pointer.offset) /
          scale,
      ),
    );
    render();
  });
  active.addEventListener("pointerup", (event) => {
    if (event.pointerId !== pointer?.id) return;
    pointer = null;
    active.classList.remove("held");
    if (active.hasPointerCapture(event.pointerId))
      active.releasePointerCapture(event.pointerId);
    drop();
  });
  active.addEventListener("pointercancel", cancelInput);
  active.addEventListener("lostpointercapture", cancelInput);
  active.addEventListener("keydown", (event) => {
    if (!ui.running || state !== "aim") return;
    if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
      event.preventDefault();
      swing.target = Math.max(
        current.width / 2 + 30,
        Math.min(
          400 - current.width / 2 - 30,
          swing.target + (event.key === "ArrowLeft" ? -8 : 8),
        ),
      );
      render();
    } else if (
      (event.code === "Space" || event.key === "Enter") &&
      !event.repeat
    ) {
      event.preventDefault();
      drop();
    }
  });
  prepare();
}
function loop(now: number) {
  const dt = previous ? Math.min(now - previous, 50) : 0;
  previous = now;
  if (ui.running && !document.hidden) {
    accumulator += dt;
    while (accumulator >= 1000 / 60) {
      if (state === "aim") swing.step(1 / 60);
      world.step();
      accumulator -= 1000 / 60;

      camera = Math.max(0, -world.top - Math.max(70, ground / scale - 190));
      if (state === "fall") {
        settling += 1000 / 60;
        stable = world.settled ? stable + 1000 / 60 : 0;
        if (settling > 500 && stable > 400) {
          world.markStacked();
          current = upcoming;
          upcoming = drawShape();
          prepare();
        }
      }
    }
    render();
  }
  requestAnimationFrame(loop);
}
new ResizeObserver(() => {
  if (active) render();
}).observe(ui.board);
await Promise.all(
  shapes.map(async (shape) => {
    const image = new Image();
    image.src = asset(shape.image);
    await image.decode();
    images.set(shape.image, image);
  }),
);
ui.ready({ reset, stop: cancelInput });
requestAnimationFrame(loop);
