import { mountGame } from "../../shared/ui";
import { asset } from "../../shared/catalog";
import { animate } from "../../shared/view";
import { Clawd } from "./clawd";
import { bindTouch } from "./input";
import "./style.css";

const ui = mountGame("pet");
ui.board.classList.add("pet-stage");
ui.board.innerHTML = `<div class="pet-actor"><span class="pet-shadow"></span><button class="pet-friend" aria-label="Clawd。なでるには矢印キー、包むにはスペースを長押し、触るにはEnter"><img class="single-clawd" src="${asset("clawd")}" alt="Clawd" draggable="false"></button></div>`;
const actor = ui.board.querySelector<HTMLDivElement>(".pet-actor")!;
const friend = ui.board.querySelector<HTMLButtonElement>(".pet-friend")!;
const image = friend.querySelector("img")!;
const player = animate(image, "idle");
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
let clock = 0,
  previous = 0;
let clawd = new Clawd(clock);
let x = 0,
  y = 0,
  targetX = 0,
  pointerX = 0;
let dragX = 0,
  dragY = 0,
  isHeld = false;
let lastMood = "";

function render() {
  const mood = clawd.tick(clock);
  const appearance = mood === "cry" && clawd.agitation >= 3 ? "loudCry" : mood;
  if (appearance !== lastMood) {
    if (
      mood === "content" ||
      mood === "cradle" ||
      mood === "notice" ||
      mood === "relax"
    ) {
      player.stop();
      image.src = asset(
        mood === "content"
          ? "clawd-love"
          : mood === "cradle"
            ? "clawd-in-hands"
            : mood === "relax"
              ? "clawd-blink-half"
              : "clawd",
      );
    } else
      player.play(mood === "cry" && clawd.agitation >= 3 ? "loudCry" : mood);
    lastMood = appearance;
  }
  friend.dataset.mood = mood;
  actor.dataset.activity = clawd.activity;
  actor.dataset.held = String(isHeld);
}
function release(gentle: boolean) {
  clawd.release(clock, gentle);
  isHeld = false;
  x += dragX;
  y += dragY;
  dragX = dragY = 0;
  targetX = x;
  render();
}
const input = bindTouch(friend, {
  now: () => clock,
  notice() {
    if (ui.running) {
      clawd.notice(clock);
      render();
    }
  },
  stroke(gentle) {
    clawd.stroke(clock, gentle);
    render();
  },
  tap() {
    clawd.tap(clock);
    render();
  },
  lift() {
    clawd.lift(clock);
    isHeld = true;
    render();
  },
  cradle() {
    clawd.cradle(clock);
    isHeld = true;
    render();
  },
  move(dx, dy) {
    const boundX = Math.max(
      0,
      (ui.board.clientWidth - friend.offsetWidth) / 2 - 4,
    );
    const boundY = Math.max(
      0,
      (ui.board.clientHeight - friend.offsetHeight) / 2 - 8,
    );
    dragX = Math.max(-boundX - x, Math.min(boundX - x, dx));
    dragY = Math.max(-boundY - y, Math.min(boundY - y, dy));
  },
  release,
  cancel() {
    clawd.cancel(clock);
    isHeld = false;
    dragX = dragY = 0;
    render();
  },
});
ui.board.addEventListener("pointermove", (event) => {
  const rect = ui.board.getBoundingClientRect();
  pointerX = event.clientX - rect.left - rect.width / 2;
});
ui.board.addEventListener("pointerleave", () => {
  pointerX = 0;
});
function bounds() {
  const horizontal = Math.max(
    0,
    (ui.board.clientWidth - friend.offsetWidth) / 2 - 4,
  );
  x = Math.max(-horizontal, Math.min(horizontal, x));
  targetX = Math.max(-horizontal, Math.min(horizontal, targetX));
  const vertical = Math.max(
    0,
    (ui.board.clientHeight - friend.offsetHeight) / 2 - 8,
  );
  y = Math.max(-vertical, Math.min(vertical, y));
}
new ResizeObserver(bounds).observe(ui.board);
function reset() {
  input.reset();
  clock = previous = 0;
  clawd = new Clawd(clock);
  x = y = targetX = pointerX = dragX = dragY = 0;
  isHeld = false;
  lastMood = "";
  actor.style.translate = "0px 0px";
  render();
}
function loop(now: number) {
  const dt = previous ? Math.min(now - previous, 60) : 0;
  previous = now;
  if (ui.running && !document.hidden) {
    clock += dt;
    render();
    if (!isHeld) {
      const canApproach = clawd.mood === "idle" || clawd.mood === "dance";
      if (canApproach && clawd.trust >= 2) targetX = pointerX * 0.4;
      if (!reduced.matches) {
        x += Math.max(-dt * 0.035, Math.min(dt * 0.035, targetX - x));
        y += Math.max(-dt * 0.08, Math.min(dt * 0.08, -y));
      } else {
        x = targetX;
        y = 0;
      }
      bounds();
    }
    const bounce =
      clawd.mood === "dance" && !reduced.matches
        ? -Math.abs(Math.sin(clock / 180)) * 6
        : 0;
    actor.style.translate = `${x + dragX}px ${y + dragY + bounce}px`;
  }
  requestAnimationFrame(loop);
}
ui.ready({ reset, stop: () => input.reset() });
requestAnimationFrame(loop);
