import { mountGame } from "../../shared/ui";
import { Moving, generatedRooms } from "./model";
import { MoveView, type MoveRound } from "./view";
import { moveInput } from "./input";
import "./style.css";

const ui = mountGame("move");
let rooms = generatedRooms();
const round: MoveRound = {
  game: new Moving(rooms[0]),
  level: 0,
  total: rooms.length,
};
const view = new MoveView(ui, round);
let began = 0;
let cancelAdvance: (() => void) | undefined;

function update() {
  view.refresh();
  if (round.game.complete && !cancelAdvance) {
    const seconds = Math.ceil((performance.now() - began) / 1000);
    cancelAdvance = ui.after(900, () => {
      cancelAdvance = undefined;
      if (round.level === rooms.length - 1)
        ui.finish({ title: "クリア", detail: `かかった時間：${seconds}秒` });
      else {
        round.level++;
        reset();
      }
    });
  }
}

const input = moveInput(ui, view, {
  place(x, y) {
    if (view.selected === null || round.game.complete) return;
    if (!round.game.place(view.selected, x, y)) {
      view.showPreview(x, y);
      return;
    }
    view.selected = null;
    update();
  },
  rotate(index, centerX, centerY) {
    round.game.remove(index);
    round.game.rotate(index);
    const size = round.game.dimensions(index);
    view.moveLoose(
      index,
      centerX - (size.width * view.layout.cell) / 2,
      centerY - (size.height * view.layout.cell) / 2,
    );
    view.selected = null;
    update();
  },
  remove(index, x, y) {
    round.game.remove(index);
    view.moveLoose(index, x, y);
    view.selected = null;
    update();
  },
});

function reset() {
  ui.focus.transition(ui.board, () => {
    cancelAdvance?.();
    cancelAdvance = undefined;
    input.reset();
    round.game = new Moving(rooms[round.level]);
    view.reset();
  });
}

ui.ready({
  reset: () => {
    rooms = generatedRooms();
    round.level = 0;
    round.total = rooms.length;
    began = 0;
    reset();
  },
  start: () => {
    began = performance.now();
  },
  stop: input.cancel,
});
