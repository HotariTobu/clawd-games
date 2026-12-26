import { characters, characterMotion } from "../../shared/characters";
import { mountGame } from "../../shared/ui";
import { asset } from "../../shared/catalog";
import { animate } from "../../shared/view";
import { MemorySession, pairCounts } from "./session";
const ui = mountGame("memory");
let session: MemorySession;
let advancing = false;
const players: (ReturnType<typeof animate> | undefined)[] = [];
const states: string[] = [];
// The maximum-size card pool retains DOM identity across rounds and replay.
const grid = document.createElement("div");
grid.className = "card-grid memory-grid";
const cards = Array.from(
  { length: Math.max(...pairCounts) * 2 },
  (_, index) => {
    const button = document.createElement("button");
    button.dataset.index = String(index);
    const image = document.createElement("img");
    image.alt = "";
    const back = document.createElement("span");
    back.textContent = "✳";
    button.append(image, back);
    grid.append(button);
    button.onclick = () => {
      if (!ui.running || advancing) return;
      const result = session.game.flip(index);
      if (result === "ignored") return;
      render();
      if (result === "miss")
        ui.after(850, () => {
          session.game.close();
          render();
        });
      if (session.game.complete) {
        advancing = true;
        ui.after(900, () => {
          if (session.complete)
            ui.finish({
              title: "クリア",
              detail: `3ラウンド完了 · 挑戦回数：${session.totalTurns}回`,
            });
          else
            ui.focus.transition(ui.board, () => {
              session.next();
              advancing = false;
              render();
            });
        });
      }
    };
    return { button, image, back };
  },
);
ui.board.append(grid);
function render() {
  const game = session.game,
    count = pairCounts[session.round];
  ui.board.dataset.round = String(session.round + 1);
  ui.status.textContent = `${session.round + 1} / ${pairCounts.length} · ${game.matched.size / 2} / ${count}組 · ${session.totalTurns}回`;
  grid.style.setProperty("--columns", count === 3 ? "3" : "4");
  grid.style.setProperty("--rows", count === 6 ? "3" : "2");
  cards.forEach(({ button, image, back }, index) => {
    const active = index < game.cards.length;
    ui.focus.hidden(button, !active);
    if (!active) {
      players[index]?.stop();
      players[index] = undefined;
      states[index] = "";
      return;
    }
    const name = game.cards[index],
      matched = game.matched.has(index),
      visible = matched || game.open.includes(index);
    button.className = `memory-card ${matched ? "matched" : visible ? "" : "face-down"}`;
    button.setAttribute(
      "aria-label",
      `${index + 1}番${matched ? "：おそろい" : visible ? "：めくったカード" : "：裏向きのカード"}`,
    );
    ui.focus.disabled(button, matched);
    characterMotion(image, name, matched, true);
    image.hidden = !visible;
    back.hidden = visible;
    const state = `${session.round}:${name}:${matched}`;
    if (states[index] !== state) {
      players[index]?.stop();
      players[index] = undefined;
      image.src = asset(name);
      const animation = characters.find(
        (character) => character.image === name,
      )?.animation;
      if (matched && animation) players[index] = animate(image, animation);
      states[index] = state;
    }
  });
}
ui.ready({
  reset: () => {
    ui.focus.transition(ui.board, () => {
      session = new MemorySession();
      advancing = false;
      render();
    });
  },
});
