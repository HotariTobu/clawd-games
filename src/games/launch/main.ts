import { icon } from "../../shared/icons";
import { mountGame } from "../../shared/ui";
import { asset } from "../../shared/assets";
import {
  generatedCushions,
  launchPoint,
  origin,
  velocity,
  trajectory,
  landed,
  type Point,
} from "./model";
import "./style.css";
const ui = mountGame("launch");
ui.board.innerHTML = `<div class="launch-field"><svg class="launch-guide" viewBox="0 0 1000 1000" preserveAspectRatio="none" aria-hidden="true"><path></path></svg><span class="launch-perch"></span><span class="launch-cushion"></span><button class="launch-clawd" aria-label="Clawdを引っ張って飛ばす。矢印キーで狙い、Enterかスペースで飛ばす"><img src="${asset("clawd")}" alt="Clawd"></button></div>`;
ui.controls.innerHTML = `<button class="pill text-action" id="retry" aria-label="やり直す">${icon("replay")}<span>やり直す</span></button>`;
const field = ui.board.querySelector<HTMLDivElement>(".launch-field")!;
const friend = field.querySelector<HTMLButtonElement>(".launch-clawd")!;
const image = friend.querySelector("img")!;
const cushion = field.querySelector<HTMLElement>(".launch-cushion")!;
const path = field.querySelector("path")!;
const guideElement = field.querySelector<SVGElement>(".launch-guide")!;
let cushions: ReturnType<typeof generatedCushions>;
let cancelAdvance: (() => void) | undefined;
let level = 0,
  tries = 0,
  phase: "aim" | "flight" | "miss" | "landed" = "aim";
let pull: Point = { x: 0, y: 0 },
  v: Point = { x: 0, y: 0 },
  position: Point = { ...origin };
let releasePoint: Point = { ...origin };
let dragStart: Point = { ...origin };
let flight = 0,
  previous = 0,
  delay = 0;
let pointer: number | null = null;
let anchor: Point = { x: 0, y: 0 };
function guide() {
  guideElement.style.visibility =
    phase === "aim" && Math.hypot(pull.x, pull.y) > 0.005
      ? "visible"
      : "hidden";
  const speed = velocity(pull);
  path.setAttribute(
    "d",
    Array.from({ length: 19 }, (_, i) => {
      const point = trajectory(speed, i * 0.035, position);
      return `${i ? "L" : "M"}${point.x * 1000},${point.y * 1000}`;
    }).join(" "),
  );
}
function render() {
  const target = cushions[level];
  cushion.style.left = `${(target.x - target.width / 2) * 100}%`;
  cushion.style.top = `${target.y * 100}%`;
  cushion.style.width = `${target.width * 100}%`;
  friend.style.left = `${position.x * 100}%`;
  friend.style.top = `${position.y * 100}%`;
  image.src = asset(
    phase === "flight"
      ? "clawd-gunyari"
      : phase === "landed"
        ? "clawd-love"
        : phase === "miss"
          ? "clawd-surprised"
          : pointer !== null
            ? "clawd-pinch"
            : "clawd",
  );
  ui.focus.disabled(friend, phase !== "aim");
  field.dataset.phase = phase;
  ui.status.textContent = `${level + 1} / ${cushions.length} · 飛ばした回数：${tries}回`;
  guide();
}
function cancelInput() {
  const captured = pointer;
  pointer = null;
  if (captured !== null && friend.hasPointerCapture(captured))
    friend.releasePointerCapture(captured);
}
function resetAttempt() {
  cancelAdvance?.();
  cancelAdvance = undefined;
  cancelInput();
  anchor = { x: 0, y: 0 };
  pull = { x: 0, y: 0 };
  v = { x: 0, y: 0 };
  phase = "aim";
  position = launchPoint(pull);
  flight = delay = 0;
  render();
}
function reset() {
  cushions = generatedCushions();
  level = tries = previous = 0;
  resetAttempt();
}
function shoot() {
  if (!ui.running || phase !== "aim") return;
  v = velocity(pull);
  phase = "flight";
  flight = 0;
  releasePoint = { ...position };
  tries++;
  render();
}
friend.addEventListener("pointerdown", (event) => {
  if (!ui.running || event.button !== 0 || phase !== "aim" || pointer !== null)
    return;
  event.preventDefault();
  pointer = event.pointerId;
  anchor = { x: event.clientX, y: event.clientY };
  dragStart = { ...position };
  pull = { x: 0, y: 0 };
  friend.setPointerCapture(pointer);
  render();
});
friend.addEventListener("pointermove", (event) => {
  if (event.pointerId !== pointer) return;
  const rect = field.getBoundingClientRect();
  pull = {
    x: (event.clientX - anchor.x) / rect.width,
    y: (event.clientY - anchor.y) / rect.height,
  };
  const length = Math.hypot(pull.x, pull.y),
    scale = length > 0.19 ? 0.19 / length : 1;
  pull.x *= scale;
  pull.y *= scale;
  position = { x: dragStart.x + pull.x, y: dragStart.y + pull.y };
  render();
});
friend.addEventListener("pointerup", (event) => {
  if (event.pointerId !== pointer) return;
  pointer = null;
  if (friend.hasPointerCapture(event.pointerId))
    friend.releasePointerCapture(event.pointerId);
  if (Math.hypot(pull.x, pull.y) > 0.02) shoot();
  else resetAttempt();
});
friend.addEventListener("pointercancel", () => {
  if (pointer !== null) resetAttempt();
});
friend.addEventListener("lostpointercapture", () => {
  if (pointer !== null) resetAttempt();
});
friend.addEventListener("keydown", (event) => {
  if (!ui.running || phase !== "aim") return;
  if (event.key.startsWith("Arrow")) {
    event.preventDefault();
    pull.x = Math.max(
      -0.18,
      Math.min(
        0,
        pull.x +
          (event.key === "ArrowLeft"
            ? -0.012
            : event.key === "ArrowRight"
              ? 0.012
              : 0),
      ),
    );
    pull.y = Math.max(
      0,
      Math.min(
        0.18,
        pull.y +
          (event.key === "ArrowUp"
            ? 0.012
            : event.key === "ArrowDown"
              ? -0.012
              : 0),
      ),
    );
    position = launchPoint(pull);
    render();
  } else if (
    (event.key === "Enter" || event.code === "Space") &&
    !event.repeat
  ) {
    event.preventDefault();
    shoot();
  }
});
document.querySelector<HTMLButtonElement>("#retry")!.onclick = resetAttempt;
function loop(now: number) {
  const dt = previous ? Math.min((now - previous) / 1000, 0.04) : 0;
  previous = now;
  if (ui.running && !document.hidden) {
    if (phase === "flight") {
      const before = position;
      flight += dt;
      position = trajectory(v, flight, releasePoint);
      if (landed(before, position, cushions[level])) {
        phase = "landed";
        position.y = cushions[level].y;
        cancelAdvance = ui.after(900, () => {
          cancelAdvance = undefined;
          if (level === cushions.length - 1)
            ui.finish({ title: "クリア", detail: `飛ばした回数：${tries}回` });
          else {
            level++;
            resetAttempt();
          }
        });
      } else if (
        position.x < -0.1 ||
        position.x > 1.1 ||
        position.y > 1.1 ||
        flight > 3
      ) {
        phase = "miss";
        delay = 0.8;
      }
      render();
    } else if (phase === "miss") {
      delay -= dt;
      if (delay <= 0) resetAttempt();
    }
  }
  requestAnimationFrame(loop);
}
ui.ready({ reset, stop: cancelInput });
requestAnimationFrame(loop);
