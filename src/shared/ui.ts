import { homeURL } from "./links";
import { icon } from "./icons";
import { gameFocus } from "./focus";
import {
  GameCycle,
  type CycleActions,
  type CyclePhase,
  type GameResult,
} from "./cycle";
import { games, type GameId } from "./catalog";
export function mountGame(id: GameId) {
  const game = games.find((g) => g.id === id)!;
  document.body.classList.add("game-body");
  document.body.dataset.game = id;
  document.querySelector<HTMLDivElement>("#app")!.innerHTML = `
    <header class="game-header"><a class="icon-button" href="${homeURL}" aria-label="ゲーム一覧へ">${icon("list")}</a><h1>${game.title}</h1><button class="icon-button" id="restart" aria-label="はじめから">${icon("replay")}</button></header>
    <main class="game-page"><section class="play-shell ${game.color}" aria-label="${game.title}"><div class="game-toolbar"><span id="status" role="status" aria-live="polite"></span></div><div id="board" class="board"></div><div id="controls" class="controls"></div></section></main>`;
  const board = document.querySelector<HTMLDivElement>("#board")!;
  board.tabIndex = -1;
  board.setAttribute("aria-label", "プレイエリア");
  const controls = document.querySelector<HTMLDivElement>("#controls")!;
  const restart = document.querySelector<HTMLButtonElement>("#restart")!;
  const overlay = document.createElement("div");
  overlay.className = "cycle-overlay";
  overlay.hidden = true;
  overlay.setAttribute("role", "dialog");
  const startButton = document.createElement("button");
  startButton.className = "cycle-start";
  startButton.setAttribute("aria-label", "スタート");
  startButton.innerHTML = icon("play");
  const resultView = document.createElement("div");
  resultView.className = "cycle-result";
  resultView.innerHTML = `<h2></h2><output></output><div class="cycle-actions"><button class="pill primary" aria-label="もう一度">${icon("replay")}<span>もう一度</span></button><a class="pill" href="${homeURL}" aria-label="ゲーム一覧へ">${icon("list")}<span>ゲーム一覧へ</span></a></div>`;
  const replayButton = resultView.querySelector("button")!;
  overlay.append(startButton, resultView);
  document.querySelector(".play-shell")!.append(overlay);
  let cycle: GameCycle | undefined;
  const focus = gameFocus(board);
  document.body.dataset.input = "pointer";
  document.addEventListener(
    "pointerdown",
    () => {
      document.body.dataset.input = "pointer";
    },
    true,
  );
  document.addEventListener(
    "keydown",
    () => {
      document.body.dataset.input = "keyboard";
    },
    true,
  );
  function present(phase: CyclePhase, result?: GameResult) {
    document.body.dataset.cycle = phase;
    if (phase === "playing") {
      board.inert = controls.inert = false;
      focus.move(board);
      overlay.hidden = true;
      return;
    }
    overlay.hidden = false;
    overlay.setAttribute("aria-label", phase === "ready" ? "スタート" : "結果");
    startButton.hidden = phase !== "ready";
    resultView.hidden = phase !== "result";
    if (result !== undefined) {
      resultView.querySelector("h2")!.textContent = result.title;
      resultView.querySelector("output")!.textContent = result.detail;
    }
    focus.move(phase === "ready" ? startButton : replayButton);
    board.inert = controls.inert = true;
  }
  startButton.onclick = () => cycle?.begin();
  replayButton.onclick = () => cycle?.replay();
  restart.onclick = () => cycle?.restart();
  return {
    get running() {
      return cycle?.phase === "playing";
    },
    focus,
    ready(actions: CycleActions) {
      cycle = new GameCycle(actions, present);
      cycle.restart();
    },
    after(milliseconds: number, action: () => void) {
      return cycle?.after(milliseconds, action) ?? (() => {});
    },
    finish(result: GameResult) {
      cycle?.finish(result);
    },
    board,
    controls,
    status: document.querySelector<HTMLElement>("#status")!,
  };
}
export function shuffled<T>(items: readonly T[], random = Math.random): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}
