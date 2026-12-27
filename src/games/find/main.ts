import { characters, characterMotion } from "../../shared/characters";
import { variationBag } from "../../shared/variations";
import { mountGame } from "../../shared/ui";
import { shuffled } from "../../shared/random";
import { asset } from "../../shared/assets";
import { animations, type Frame } from "../../shared/animations";
import { silhouettes } from "./silhouettes";
import { Meadow } from "./world";
import "./style.css";

const ui = mountGame("find");
const kinds = characters.filter((character) => character.meadow);
let drawTarget = variationBag(kinds);
let round = 0,
  mistakes = 0,
  locked = false;
let world: Meadow | undefined;
let cast: (typeof kinds)[number][] = [];
let target: (typeof kinds)[number];
let buttons: HTMLButtonElement[] = [];
let resting = new Set<number>();
let mirrored: boolean[] = [];
let elapsed = 0,
  previous = 0;
let scene: HTMLDivElement;
const reduced = matchMedia("(prefers-reduced-motion: reduce)");

function status() {
  ui.status.textContent = `${Math.min(round + 1, 10)} / 10 · × ${mistakes}`;
}
function layout() {
  if (!scene || !cast.length) return;
  const rect = scene.getBoundingClientRect();
  if (rect.width < 20 || rect.height < 20) return;
  const next = new Meadow(
    rect.width,
    rect.height,
    cast.length,
    Math.random,
    cast.map((kind, i) => ({
      silhouette: silhouettes[kind.image],
      mirrored: mirrored[i],
    })),
  );
  // Keep the unique target even if a very small viewport fits fewer residents.
  world = next;
  buttons.forEach((button, i) =>
    ui.focus.hidden(button, i >= next.residents.length),
  );
  draw();
}
function frameAt(frames: readonly Frame[], time: number) {
  let position = time % frames.reduce((total, frame) => total + frame[1], 0);
  for (const [file, duration] of frames) {
    if (position < duration) return file;
    position -= duration;
  }
  return frames[0][0];
}
function draw() {
  if (!world) return;
  world.residents.forEach((resident, i) => {
    const button = buttons[i];
    const bounce =
      !reduced.matches && resident.walking
        ? Math.abs(Math.sin((elapsed + resident.phase) / 140)) * 2
        : 0;
    button.style.width = `${resident.size}px`;
    button.style.height = `${resident.size}px`;
    button.style.left = `${resident.x - resident.size / 2}px`;
    button.style.top = `${resident.y - resident.size / 2}px`;
    button.style.setProperty("--hop", `${-bounce}px`);
    const kind = cast[i];
    const file =
      kind.animation && !reduced.matches
        ? frameAt(animations[kind.animation], elapsed + resident.phase)
        : kind.image;
    const image = button.querySelector("img")!;
    characterMotion(image, kind.image, true, true);
    if (image.dataset.frame !== file) {
      image.src = asset(file);
      image.dataset.frame = file;
    }
  });
}
function next() {
  locked = false;
  world = undefined;
  if (round === 10) {
    locked = true;
    ui.finish({
      title: "クリア",
      detail: `10体見つけた · 間違い：${mistakes}回`,
    });
    return;
  }
  target = drawTarget();
  const pool = shuffled(kinds.filter((kind) => kind !== target));
  const count = round < 3 ? 12 : round < 6 ? 18 : 24;
  const others = shuffled(
    Array.from({ length: count - 1 }, (_, i) => pool[i % pool.length]),
  );
  // Place the target first for layout guarantees; its position is still random.
  cast = [target, ...others];
  mirrored = cast.map(
    (kind) => kind.image !== "clawd-limited" && Math.random() < 0.5,
  );
  resting = new Set(cast.flatMap((kind, i) => (!kind.walk ? [i] : [])));
  status();
  ui.focus.transition(ui.board, () => {
    ui.board.innerHTML = `<div class="find-clue" aria-label="お題"><span class="find-facing" data-mirrored="${mirrored[0]}"><img src="${asset(target.image)}" alt="探すClawd"></span></div><div class="find-meadow" aria-label="Clawdの広場"><span class="meadow-patch patch-one" aria-hidden="true"></span><span class="meadow-patch patch-two" aria-hidden="true"></span><span class="meadow-patch patch-three" aria-hidden="true"></span>${cast.map((kind, i) => `<button class="find-resident" data-index="${i}" aria-label="${i + 1}番のClawd"><span class="resident-shadow"></span><span class="find-facing" data-mirrored="${mirrored[i]}"><img src="${asset(kind.image)}" alt="" draggable="false"></span><span class="find-mark" aria-hidden="true"></span></button>`).join("")}</div>`;
  });
  scene = ui.board.querySelector<HTMLDivElement>(".find-meadow")!;
  buttons = [...scene.querySelectorAll<HTMLButtonElement>(".find-resident")];
  buttons.forEach(
    (button, i) =>
      (button.onclick = () => {
        if (!ui.running || locked) return;
        if (cast[i] === target) {
          locked = true;
          round++;
          button.classList.add("found");
          button.querySelector(".find-mark")!.textContent = "✓";
          ui.status.textContent = `${round} / 10 · × ${mistakes}`;
          ui.after(850, next);
        } else {
          if (button.classList.contains("wrong")) return;
          mistakes++;
          status();
          button.classList.add("wrong");
          button.querySelector(".find-mark")!.textContent = "×";
        }
      }),
  );
  layout();
}
new ResizeObserver(layout).observe(ui.board);
function loop(now: number) {
  const delta = previous ? Math.min(now - previous, 60) : 0;
  previous = now;
  if (ui.running && !document.hidden && !locked) {
    elapsed += delta;
    if (!reduced.matches) world?.step(delta, resting);
    draw();
  }
  requestAnimationFrame(loop);
}
ui.ready({
  reset: () => {
    round = mistakes = elapsed = previous = 0;
    drawTarget = variationBag(kinds);
    next();
  },
});
requestAnimationFrame(loop);
