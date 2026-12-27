import { characterMotion } from "../../shared/characters";
import { mountGame } from "../../shared/ui";
import { asset } from "../../shared/assets";
import { Hide } from "./model";
import "./style.css";
const ui = mountGame("hide");
ui.board.innerHTML =
  '<div class="hide-room"></div><p class="hide-cue" role="status"></p>';
const cue = ui.board.querySelector<HTMLElement>(".hide-cue")!;
const room = ui.board.querySelector<HTMLDivElement>(".hide-room")!;
let game = new Hide(),
  time = 0,
  previous = 0,
  due = 0,
  swaps = 0;
let boxes: HTMLButtonElement[] = [];
function layout() {
  const count = game.order.length;
  const size = Math.min(
    125,
    room.clientWidth / (count + 0.6),
    room.clientHeight * 0.42,
  );
  const gap = Math.min(20, size * 0.18);
  const left = (room.clientWidth - (size * count + gap * (count - 1))) / 2;
  boxes.forEach((box, identity) => {
    const index = game.order.indexOf(identity);
    box.style.width = `${size}px`;
    box.style.height = `${size}px`;
    box.style.left = `${left + index * (size + gap)}px`;
    box.style.setProperty("--box-size", `${size}px`);
  });
}
function render() {
  ui.board.dataset.phase = game.phase;
  cue.textContent = {
    idle: "",
    peek: "この箱を覚えてね",
    shuffle: "よく見てね",
    guess: "どの箱かな？",
    found: "見つけた！",
    miss: "こっちだった！",
    complete: "",
  }[game.phase];
  ui.status.textContent =
    game.phase === "idle"
      ? ""
      : `${game.round} / ${game.rounds} · 間違い：${game.mistakes}回`;
  if (game.phase === "complete")
    ui.finish({
      title: "クリア",
      detail: `間違い：${game.mistakes}回`,
    });
  boxes.forEach((box, identity) => {
    ui.focus.disabled(box, game.phase !== "guess");
    box.classList.toggle("occupied", identity === game.target);
    box.classList.toggle(
      "revealed",
      identity === game.target &&
        ["peek", "found", "miss", "complete"].includes(game.phase),
    );
  });
  layout();
}
function populate() {
  ui.focus.transition(room, () => {
    room.innerHTML = game.order
      .map(
        (identity) =>
          `<button class="hide-box" data-box="${identity}" aria-label="${identity + 1}番の箱"><img class="hidden-friend" src="${asset(game.image)}" alt="Clawd"><span class="box-face" aria-hidden="true"><span class="box-tape"></span><span class="box-seam"></span></span></button>`,
      )
      .join("");
  });
  boxes = [...room.querySelectorAll<HTMLButtonElement>(".hide-box")];
  boxes.forEach((box) =>
    characterMotion(box.querySelector("img")!, game.image),
  );
  boxes.forEach(
    (box, identity) =>
      (box.onclick = () => {
        if (!ui.running || game.phase !== "guess") return;
        const correct = game.guess(identity);
        box.classList.toggle("wrong", !correct);
        due = time + 1500;
        render();
      }),
  );
}
function reset() {
  game = new Hide();
  time = previous = due = swaps = 0;
  game.begin();
  populate();
  render();
}
function begin() {
  due = time + 1900;
}
new ResizeObserver(layout).observe(room);
function loop(now: number) {
  const delta = previous ? Math.min(60, now - previous) : 0;
  previous = now;
  if (ui.running && !document.hidden) {
    time += delta;
    if (time >= due) {
      if (game.phase === "peek") {
        game.phase = "shuffle";
        due = time + 650;
        render();
      } else if (game.phase === "shuffle") {
        if (swaps < game.round + 2) {
          game.swap();
          swaps++;
          layout();
          due = time + Math.max(650, 1050 - game.round * 55);
        } else {
          game.phase = "guess";
          render();
        }
      } else if (game.phase === "found" || game.phase === "miss") {
        game.next();
        if ((game.phase as string) === "complete") render();
        else {
          swaps = 0;
          populate();
          due = time + 1900;
          render();
        }
      }
    }
  }
  requestAnimationFrame(loop);
}
ui.ready({ reset, start: begin });
requestAnimationFrame(loop);
