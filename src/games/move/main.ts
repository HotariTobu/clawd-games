import { characterMotion } from "../../shared/characters";
import { icon } from "../../shared/icons";
import { mountGame } from "../../shared/ui";
import { asset } from "../../shared/assets";
import { Moving, generatedRooms } from "./model";
import { arrange, dropCell, type Layout, type Rect } from "./layout";
import "./style.css";
const ui = mountGame("move");
ui.controls.innerHTML = `<div class="rotation-zone" tabindex="0" role="button" aria-label="回転ゾーン。ピースを運ぶと90度回転。キーボードではピースを選び、ここでEnter">${icon("rotate")}<span class="rotation-shape" aria-hidden="true" hidden></span></div>`;
ui.board.innerHTML =
  '<div class="move-room" aria-label="部屋"></div><div class="move-preview" aria-hidden="true" hidden></div><div class="room-clear" aria-hidden="true" hidden>✦</div><p class="move-warning" role="status"></p>';
const roomElement = ui.board.querySelector<HTMLDivElement>(".move-room")!;
const preview = ui.board.querySelector<HTMLDivElement>(".move-preview")!;
const zone = ui.controls.querySelector<HTMLDivElement>(".rotation-zone")!;
const rotationShape = zone.querySelector<HTMLElement>(".rotation-shape")!;
const warning = ui.board.querySelector<HTMLElement>(".move-warning")!;
const clear = ui.board.querySelector<HTMLElement>(".room-clear")!;
let rooms = generatedRooms();
let trayOrder: number[] = [];
let level = 0,
  game = new Moving(rooms[0]),
  selected: number | null = null;
let began = 0;
let layout: Layout;
let cancelAdvance: (() => void) | undefined;
let loose: { x: number; y: number }[] = [];
let viewport = { width: 0, height: 0 };
let buttons: HTMLButtonElement[] = [];
let solvable = true,
  suppressClick = false,
  topLayer = 2;
let hover: { x: number; y: number } | null = null;
type Drag = {
  index: number;
  pointer: number;
  startX: number;
  startY: number;
  grabX: number;
  grabY: number;
  moved: boolean;
  x: number;
  y: number;
  left: number;
  top: number;
  outside: boolean;
};
let drag: Drag | null = null;
function position(element: HTMLElement, rect: Rect) {
  element.style.left = `${rect.x}px`;
  element.style.top = `${rect.y}px`;
  element.style.width = `${rect.width}px`;
  element.style.height = `${rect.height}px`;
}
function pieceRect(index: number): Rect {
  const placed = game.placements[index],
    size = game.dimensions(index);
  return {
    x: placed ? layout.room.x + placed.x * layout.cell : loose[index].x,
    y: placed ? layout.room.y + placed.y * layout.cell : loose[index].y,
    width: size.width * layout.cell,
    height: size.height * layout.cell,
  };
}
function inZone(x: number, y: number) {
  const rect = zone.getBoundingClientRect();
  return x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom;
}
function rotationHint(index: number | null, active = false) {
  zone.classList.toggle("active", active);
  rotationShape.hidden = index === null;
  if (index === null) return;
  const size = game.dimensions(index),
    unit = Math.min(9, 40 / Math.max(size.width, size.height));
  rotationShape.style.width = `${size.height * unit}px`;
  rotationShape.style.height = `${size.width * unit}px`;
  rotationShape.style.backgroundSize = `${unit}px ${unit}px`;
  rotationShape.style.backgroundColor = getComputedStyle(
    buttons[index],
  ).getPropertyValue("--piece-color");
}
function showPreview(x: number, y: number) {
  if (selected === null || game.complete) {
    preview.hidden = true;
    return;
  }
  const size = game.dimensions(selected),
    conflicts = game.conflicts(selected, x, y);
  preview.hidden = false;
  preview.classList.toggle("invalid", conflicts.length > 0);
  preview.dataset.valid = String(!conflicts.length);
  preview.dataset.x = String(x);
  preview.dataset.y = String(y);
  position(preview, {
    x: layout.room.x + x * layout.cell,
    y: layout.room.y + y * layout.cell,
    width: size.width * layout.cell,
    height: size.height * layout.cell,
  });
  preview.style.gridTemplateColumns = `repeat(${size.width},1fr)`;
  preview.innerHTML = Array.from(
    { length: size.width * size.height },
    (_, i) =>
      `<span class="preview-cell ${conflicts.some((c) => c.x === x + (i % size.width) && c.y === y + Math.floor(i / size.width)) ? "conflict" : ""}"></span>`,
  ).join("");
}
function render() {
  if (!layout) return;
  ui.status.textContent = `${level + 1} / ${rooms.length}部屋 · ${game.placements.filter(Boolean).length} / ${game.room.pieces.length}体`;
  ui.board.dataset.complete = String(game.complete);
  ui.board.dataset.solvable = String(solvable);
  roomElement.classList.toggle("dead-end", !solvable);
  warning.textContent = solvable ? "" : "配置を見直す";
  ui.focus.hidden(zone, game.complete);
  clear.hidden = !game.complete;
  position(clear, layout.room);
  buttons.forEach((button, index) => {
    const rect = pieceRect(index);
    position(button, rect);
    button.style.setProperty("--cell", `${layout.cell}px`);
    button.dataset.rotated = String(game.rotations[index]);
    button.dataset.placed = String(!!game.placements[index]);
    button.classList.toggle("selected", index === selected && !game.complete);
    button.classList.toggle(
      "reconsider",
      !solvable && !!game.placements[index],
    );
    button.setAttribute("aria-pressed", String(index === selected));
    const size = game.dimensions(index);
    button.setAttribute(
      "aria-label",
      `${index + 1}番のClawd、${size.width}×${size.height}`,
    );
    ui.focus.disabled(button, game.complete);
  });
  rotationHint(selected);
  if (hover && !drag) showPreview(hover.x, hover.y);
  else preview.hidden = true;
}
function constrain(index: number, x: number, y: number) {
  const size = game.dimensions(index);
  return {
    x: Math.max(
      0,
      Math.min(ui.board.clientWidth - size.width * layout.cell, x),
    ),
    y: Math.max(
      0,
      Math.min(ui.board.clientHeight - size.height * layout.cell, y),
    ),
  };
}
function reflow() {
  const width = ui.board.clientWidth,
    height = ui.board.clientHeight;
  if (width < 40 || height < 40) return;
  const previous = viewport;
  const packed = arrange(
    width,
    height,
    game.room,
    trayOrder.map((i) => game.dimensions(i)),
  );
  const pieces = [...packed.pieces],
    slots = [...packed.slots];
  trayOrder.forEach((index, slot) => {
    pieces[index] = packed.pieces[slot];
    slots[index] = packed.slots[slot];
  });
  layout = { ...packed, pieces, slots };
  viewport = { width, height };
  loose = game.room.pieces.map((_, i) =>
    loose[i] && previous.width
      ? constrain(
          i,
          (loose[i].x * width) / previous.width,
          (loose[i].y * height) / previous.height,
        )
      : { x: layout.pieces[i].x, y: layout.pieces[i].y },
  );
  position(roomElement, layout.room);
  render();
}
function update() {
  solvable = game.solve() !== null;
  hover = null;
  render();
  if (game.complete && !cancelAdvance) {
    const seconds = Math.ceil((performance.now() - began) / 1000);
    cancelAdvance = ui.after(900, () => {
      cancelAdvance = undefined;
      if (level === rooms.length - 1)
        ui.finish({
          title: "クリア",
          detail: `かかった時間：${seconds}秒`,
        });
      else {
        level++;
        reset();
      }
    });
  }
}
function put(x: number, y: number) {
  if (selected === null || game.complete) return;
  if (!game.place(selected, x, y)) {
    showPreview(x, y);
    return;
  }
  selected = null;
  update();
}
function reset() {
  ui.focus.transition(ui.board, rebuild);
}
function rebuild() {
  cancelAdvance?.();
  cancelAdvance = undefined;
  suppressClick = false;
  cancel();
  game = new Moving(rooms[level]);
  selected = null;
  hover = null;
  loose = [];
  viewport = { width: 0, height: 0 };
  topLayer = 2;
  trayOrder = game.room.pieces.map((_, i) => i);
  for (let i = trayOrder.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [trayOrder[i], trayOrder[j]] = [trayOrder[j], trayOrder[i]];
  }
  buttons.forEach((button) => button.remove());
  buttons = game.room.pieces.map((piece, index) => {
    const button = document.createElement("button");
    button.className = `move-piece piece-${index}`;
    button.dataset.piece = String(index);
    button.innerHTML = `<img src="${asset(piece.image)}" alt="" draggable="false">`;
    characterMotion(button.querySelector("img")!, piece.image);
    ui.board.append(button);
    return button;
  });
  roomElement.style.gridTemplateColumns = `repeat(${game.room.width},1fr)`;
  roomElement.style.gridTemplateRows = `repeat(${game.room.height},1fr)`;
  roomElement.innerHTML = Array.from(
    { length: game.room.width * game.room.height },
    (_, i) =>
      `<button class="room-cell" data-cell="${i}" aria-label="${(i % game.room.width) + 1}列${Math.floor(i / game.room.width) + 1}行"></button>`,
  ).join("");
  solvable = game.solve() !== null;
  reflow();
}
function cancel() {
  if (!drag) return;
  const current = drag;
  drag = null;
  buttons[current.index].classList.remove("dragging");
  if (ui.board.hasPointerCapture(current.pointer))
    ui.board.releasePointerCapture(current.pointer);
  selected = null;
  hover = null;
  render();
}
ui.board.addEventListener("click", (event) => {
  if (!ui.running || suppressClick || game.complete) return;
  const target = event.target as HTMLElement;
  const piece = target.closest<HTMLButtonElement>("[data-piece]");
  if (piece) {
    selected = Number(piece.dataset.piece);
    hover = null;
    render();
    return;
  }
  const cell = target.closest<HTMLButtonElement>("[data-cell]");
  if (cell) {
    const index = Number(cell.dataset.cell);
    put(index % game.room.width, Math.floor(index / game.room.width));
  } else {
    selected = null;
    hover = null;
    render();
  }
});
ui.board.addEventListener("pointerdown", (event) => {
  if (!ui.running || event.button !== 0 || game.complete || drag) return;
  const piece = (event.target as HTMLElement).closest<HTMLButtonElement>(
    "[data-piece]",
  );
  if (!piece) return;
  const rect = piece.getBoundingClientRect(),
    board = ui.board.getBoundingClientRect();
  selected = Number(piece.dataset.piece);
  piece.style.zIndex = String(++topLayer);
  drag = {
    index: selected,
    pointer: event.pointerId,
    startX: event.clientX,
    startY: event.clientY,
    grabX: event.clientX - rect.left,
    grabY: event.clientY - rect.top,
    moved: false,
    x: 0,
    y: 0,
    left: rect.left - board.left,
    top: rect.top - board.top,
    outside: false,
  };
  ui.board.setPointerCapture(event.pointerId);
  hover = null;
  render();
});
ui.board.addEventListener("pointermove", (event) => {
  const board = ui.board.getBoundingClientRect();
  if (drag && event.pointerId === drag.pointer) {
    if (
      Math.hypot(event.clientX - drag.startX, event.clientY - drag.startY) > 5
    )
      drag.moved = true;
    if (!drag.moved) return;
    drag.left = event.clientX - board.left - drag.grabX;
    drag.top = event.clientY - board.top - drag.grabY;
    const button = buttons[drag.index];
    button.classList.add("dragging");
    button.style.left = `${drag.left}px`;
    button.style.top = `${drag.top}px`;
    const cell = dropCell(
      { x: event.clientX - board.left, y: event.clientY - board.top },
      { x: drag.grabX, y: drag.grabY },
      layout.room,
      layout.cell,
    );
    drag.x = cell.x;
    drag.y = cell.y;
    const size = game.dimensions(drag.index);
    drag.outside =
      drag.left + size.width * layout.cell <= layout.room.x ||
      drag.left >= layout.room.x + layout.room.width ||
      drag.top + size.height * layout.cell <= layout.room.y ||
      drag.top >= layout.room.y + layout.room.height;
    const rotating = inZone(event.clientX, event.clientY);
    rotationHint(drag.index, rotating);
    if (drag.outside || rotating) preview.hidden = true;
    else showPreview(cell.x, cell.y);
  } else if (!drag && selected !== null && !game.complete) {
    const x = Math.floor(
      (event.clientX - board.left - layout.room.x) / layout.cell,
    );
    const y = Math.floor(
      (event.clientY - board.top - layout.room.y) / layout.cell,
    );
    if (x >= 0 && y >= 0 && x < game.room.width && y < game.room.height) {
      hover = { x, y };
      showPreview(x, y);
    } else {
      hover = null;
      preview.hidden = true;
    }
  }
});
// Claim the touch drag as well as the pointer stream so Chromium does not
// treat the next tap as a gesture that merely stops a fling.
ui.board.addEventListener(
  "touchmove",
  (event) => {
    if (drag?.moved && event.cancelable) event.preventDefault();
  },
  { passive: false },
);
function rotatePiece(index: number, centerX: number, centerY: number) {
  game.remove(index);
  game.rotate(index);
  const size = game.dimensions(index);
  loose[index] = constrain(
    index,
    centerX - (size.width * layout.cell) / 2,
    centerY - (size.height * layout.cell) / 2,
  );
  selected = null;
  update();
}
ui.board.addEventListener("pointerup", (event) => {
  if (!drag || event.pointerId !== drag.pointer) return;
  const current = drag;
  drag = null;
  if (ui.board.hasPointerCapture(event.pointerId))
    ui.board.releasePointerCapture(event.pointerId);
  buttons[current.index].classList.remove("dragging");
  if (!current.moved) {
    render();
    return;
  }
  suppressClick = true;
  ui.after(0, () => (suppressClick = false));
  if (inZone(event.clientX, event.clientY)) {
    const board = ui.board.getBoundingClientRect();
    rotatePiece(
      current.index,
      event.clientX - board.left,
      event.clientY - board.top,
    );
  } else if (current.outside) {
    game.remove(current.index);
    loose[current.index] = constrain(current.index, current.left, current.top);
    selected = null;
    update();
  } else if (game.canPlace(current.index, current.x, current.y))
    put(current.x, current.y);
  else {
    render();
    showPreview(current.x, current.y);
  }
});
ui.board.addEventListener("pointercancel", cancel);
ui.board.addEventListener("lostpointercapture", (event) => {
  if (drag?.pointer === event.pointerId) cancel();
});
ui.board.addEventListener("pointerleave", () => {
  if (!drag) {
    hover = null;
    preview.hidden = true;
  }
});
window.addEventListener("blur", cancel);
zone.addEventListener("keydown", (event) => {
  if (
    ui.running &&
    (event.key === "Enter" || event.key === " ") &&
    selected !== null &&
    !drag &&
    !game.complete
  ) {
    event.preventDefault();
    const rect = pieceRect(selected);
    rotatePiece(selected, rect.x + rect.width / 2, rect.y + rect.height / 2);
  }
});
new ResizeObserver(() => {
  cancel();
  hover = null;
  reflow();
}).observe(ui.board);
ui.ready({
  reset: () => {
    rooms = generatedRooms();
    level = 0;
    began = 0;
    reset();
  },
  start: () => {
    began = performance.now();
  },
  stop: cancel,
});
