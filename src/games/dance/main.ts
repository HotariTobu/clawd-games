import { icon } from "../../shared/icons";
import { mountGame } from "../../shared/ui";
import { asset } from "../../shared/assets";
import { animate } from "../../shared/view";
import { Dance, type Direction } from "./model";
import "./style.css";

const ui = mountGame("dance");
ui.board.innerHTML = `<div class="copy-heading"><span class="copy-turn" role="status"></span><div class="copy-progress" aria-label="動作の順番"></div></div><div class="copy-stage"><span class="stage-light light-teacher" aria-hidden="true"></span><span class="stage-light light-partner" aria-hidden="true"></span><div class="stage-floor" aria-hidden="true"></div><div class="copy-dancer teacher"><span class="dancer-label">お手本</span><span class="dancer-shadow" aria-hidden="true"></span><img src="${asset("clawd")}" alt="お手本のClawd"></div><span class="copy-result" aria-hidden="true"></span><div class="copy-dancer partner"><span class="dancer-label">あなた</span><span class="dancer-shadow" aria-hidden="true"></span><img src="${asset("clawd")}" alt="あなたのClawd"></div></div><div class="copy-keys" aria-label="ダンスの床パネル">${(
  [
    ["left", "左"],
    ["up", "ジャンプ"],
    ["right", "右"],
  ] as const
)
  .map(
    ([direction, label]) =>
      `<button class="copy-key" data-direction="${direction}" aria-label="${label}" disabled>${icon(direction)}<span class="panel-glint" aria-hidden="true"></span></button>`,
  )
  .join("")}</div>`;
ui.controls.innerHTML = `<button class="pill text-action" id="replay" aria-label="お手本をもう一度" hidden>${icon("replay")}<span>お手本をもう一度</span></button>`;
const replay = document.querySelector<HTMLButtonElement>("#replay")!;
const teacher = ui.board.querySelector<HTMLImageElement>(".teacher img")!;
const partner = ui.board.querySelector<HTMLImageElement>(".partner img")!;
const progress = ui.board.querySelector<HTMLDivElement>(".copy-progress")!;
const turn = ui.board.querySelector<HTMLElement>(".copy-turn")!;
const result = ui.board.querySelector<HTMLElement>(".copy-result")!;
const keys = [...ui.board.querySelectorAll<HTMLButtonElement>(".copy-key")];
const teacherIdle = animate(teacher, "idle"),
  partnerIdle = animate(partner, "idle");
let game = new Dance(),
  clock = 0,
  previous = 0;
let inputPose: Direction | null = null,
  poseUntil = 0;
let lastTeacher = "idle",
  lastPartner = "idle",
  lastProgress = "";
let lastCue = -1;
let lastPhase = "";
function move(image: HTMLImageElement, direction: Direction, wrong = false) {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  image.getAnimations().forEach((animation) => animation.cancel());
  const frames = wrong
    ? [
        { transform: "rotate(0)" },
        { transform: "rotate(-12deg) translateX(-6px)" },
        { transform: "rotate(7deg)" },
        { transform: "rotate(0)" },
      ]
    : direction === "up"
      ? [
          { transform: "translateY(0)" },
          { transform: "translateY(-18px) scale(.96,1.04)", offset: 0.4 },
          { transform: "translateY(0)" },
        ]
      : [
          { transform: "translateX(0)" },
          {
            transform: `translateX(${direction === "left" ? -14 : 14}px) rotate(${direction === "left" ? -5 : 5}deg)`,
            offset: 0.4,
          },
          { transform: "translateX(0)" },
        ];
  image.animate(frames, { duration: wrong ? 460 : 320, easing: "ease-out" });
}

function pose(
  image: HTMLImageElement,
  role: "teacher" | "partner",
  direction: Direction | "idle" | "sad",
) {
  const appearance = direction;
  const previous = role === "teacher" ? lastTeacher : lastPartner;
  if (previous === appearance) return;
  const player = role === "teacher" ? teacherIdle : partnerIdle;
  if (direction === "idle") player.play("idle");
  else {
    player.stop();
    image.src = asset(
      direction === "sad"
        ? "clawd-gunyari"
        : direction === "up"
          ? "clawd-dance"
          : `clawd-dance-${direction}`,
    );
  }
  image.parentElement!.dataset.pose = direction;
  if (role === "teacher") lastTeacher = appearance;
  else lastPartner = appearance;
}
function render() {
  game.tick(clock);
  ui.board.dataset.phase = game.phase;
  const cue = game.cue(clock);
  if (cue && cue.index !== lastCue) move(teacher, cue.direction);
  lastCue = cue?.index ?? -1;
  if (lastPhase !== game.phase) {
    turn.textContent =
      game.phase === "watch"
        ? "お手本"
        : game.phase === "input"
          ? "まねしてね"
          : game.phase === "success" || game.phase === "complete"
            ? "ぴったり！"
            : game.phase === "retry"
              ? "もう一度見てみよう"
              : "";
    lastPhase = game.phase;
  }
  const responding = clock < poseUntil && inputPose !== null;
  pose(
    teacher,
    "teacher",
    cue?.direction ??
      (responding && game.phase !== "retry" ? inputPose! : "idle"),
  );
  pose(
    partner,
    "partner",
    responding ? inputPose! : game.phase === "retry" ? "sad" : "idle",
  );
  const input = game.phase === "input";
  keys.forEach((key) => {
    ui.focus.disabled(key, !input);
    key.classList.toggle(
      "pressed",
      responding && key.dataset.direction === inputPose,
    );
    key.classList.toggle(
      "demonstrated",
      cue?.direction === key.dataset.direction,
    );
  });
  if (game.phase === "complete")
    ui.finish({
      title: "クリア",
      detail: `間違い：${game.mistakes}回 · お手本の見直し：${game.reviews}回`,
    });
  ui.focus.hidden(replay, !input);
  result.innerHTML =
    game.phase === "success" || game.phase === "complete"
      ? "✦"
      : game.phase === "retry"
        ? icon("replay")
        : "";
  ui.status.textContent = game.sequence.length
    ? `${game.round} / ${game.rounds}`
    : "";
  ui.status.setAttribute(
    "aria-label",
    game.phase === "watch"
      ? "お手本"
      : game.phase === "input"
        ? "あなたの番"
        : game.phase === "retry"
          ? "もう一度お手本"
          : game.phase === "complete"
            ? "クリア"
            : "",
  );
  const activeIndex = cue?.index ?? -1;
  const signature = `${game.phase}:${game.sequence.length}:${game.entered}:${activeIndex}`;
  if (signature !== lastProgress) {
    while (progress.childElementCount < game.sequence.length) {
      const dot = document.createElement("span");
      dot.className = "copy-dot";
      dot.setAttribute("aria-hidden", "true");
      progress.append(dot);
    }
    [...progress.children].forEach((dot, i) => {
      (dot as HTMLElement).hidden = i >= game.sequence.length;
      dot.classList.toggle(
        "done",
        (input || game.phase === "success" || game.phase === "complete") &&
          i < game.entered,
      );
      dot.classList.toggle("current", i === activeIndex);
    });
    lastProgress = signature;
  }
}
function hit(direction: Direction) {
  if (!ui.running || document.hidden) return;
  const outcome = game.hit(direction, clock);
  if (outcome === "ignored") return;
  inputPose = direction;
  poseUntil = clock + 380;
  render();
  for (const image of outcome === "wrong" ? [partner] : [teacher, partner])
    move(image, direction, outcome === "wrong");
}
keys.forEach((key) => {
  key.addEventListener("pointerdown", (event) => {
    if (event.button !== 0 || key.disabled) return;
    event.preventDefault();
    ui.focus.move(ui.board);
    hit(key.dataset.direction as Direction);
  });
  key.onclick = (event) => {
    if (event.detail === 0) hit(key.dataset.direction as Direction);
  };
});
window.addEventListener("keydown", (event) => {
  const direction = (
    { ArrowLeft: "left", ArrowUp: "up", ArrowRight: "right" } as const
  )[event.key as "ArrowLeft" | "ArrowUp" | "ArrowRight"];
  if (
    ui.running &&
    ui.board.contains(document.activeElement) &&
    direction &&
    game.phase === "input"
  ) {
    event.preventDefault();
    if (!event.repeat) hit(direction);
  }
});
replay.onclick = () => {
  game.replay(clock);
  inputPose = null;
  poseUntil = 0;
  render();
};
function loop(now: number) {
  const delta = previous ? Math.min(now - previous, 100) : 0;
  previous = now;
  if (ui.running && !document.hidden) {
    clock += delta;
    render();
  }
  requestAnimationFrame(loop);
}
ui.ready({
  reset: () => {
    game = new Dance();
    clock = previous = poseUntil = 0;
    inputPose = null;
    lastPartner = "";
    lastCue = -1;
    lastPhase = "";
    render();
  },
  start: () => {
    game.start(clock);
    render();
  },
  stop: () => {
    for (const image of [teacher, partner])
      image.getAnimations().forEach((animation) => animation.cancel());
  },
});
requestAnimationFrame(loop);
