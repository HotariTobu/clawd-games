import { characterMotion } from "../../shared/characters";
import { icon } from "../../shared/icons";
import { asset } from "../../shared/assets";
import type { mountGame } from "../../shared/ui";
import type { Moving } from "./model";
import { arrange, type Layout, type Rect } from "./layout";

type Point = { x: number; y: number };
export type MoveRound = { game: Moving; level: number; total: number };

export class MoveView {
  readonly zone: HTMLDivElement;
  private readonly room: HTMLDivElement;
  private readonly preview: HTMLDivElement;
  private readonly rotationShape: HTMLElement;
  private readonly warning: HTMLElement;
  private readonly clear: HTMLElement;
  buttons: HTMLButtonElement[] = [];
  layout!: Layout;
  selected: number | null = null;
  hover: Point | null = null;
  dragging = false;
  private solvable = true;
  private loose: Point[] = [];
  private viewport = { width: 0, height: 0 };
  private trayOrder: number[] = [];
  private topLayer = 2;

  constructor(
    private ui: ReturnType<typeof mountGame>,
    readonly round: MoveRound,
  ) {
    ui.controls.innerHTML = `<div class="rotation-zone" tabindex="0" role="button" aria-label="回転ゾーン。ピースを運ぶと90度回転。キーボードではピースを選び、ここでEnter">${icon("rotate")}<span class="rotation-shape" aria-hidden="true" hidden></span></div>`;
    ui.board.innerHTML =
      '<div class="move-room" aria-label="部屋"></div><div class="move-preview" aria-hidden="true" hidden></div><div class="room-clear" aria-hidden="true" hidden>✦</div><p class="move-warning" role="status"></p>';
    this.room = ui.board.querySelector<HTMLDivElement>(".move-room")!;
    this.preview = ui.board.querySelector<HTMLDivElement>(".move-preview")!;
    this.zone = ui.controls.querySelector<HTMLDivElement>(".rotation-zone")!;
    this.rotationShape =
      this.zone.querySelector<HTMLElement>(".rotation-shape")!;
    this.warning = ui.board.querySelector<HTMLElement>(".move-warning")!;
    this.clear = ui.board.querySelector<HTMLElement>(".room-clear")!;
  }

  reset() {
    const { game } = this.round;
    this.selected = null;
    this.hover = null;
    this.loose = [];
    this.viewport = { width: 0, height: 0 };
    this.topLayer = 2;
    this.trayOrder = game.room.pieces.map((_, i) => i);
    for (let i = this.trayOrder.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [this.trayOrder[i], this.trayOrder[j]] = [
        this.trayOrder[j],
        this.trayOrder[i],
      ];
    }
    this.buttons.forEach((button) => button.remove());
    this.buttons = game.room.pieces.map((piece, index) => {
      const button = document.createElement("button");
      button.className = `move-piece piece-${index}`;
      button.dataset.piece = String(index);
      button.innerHTML = `<img src="${asset(piece.image)}" alt="" draggable="false">`;
      characterMotion(button.querySelector("img")!, piece.image);
      this.ui.board.append(button);
      return button;
    });
    this.room.style.gridTemplateColumns = `repeat(${game.room.width},1fr)`;
    this.room.style.gridTemplateRows = `repeat(${game.room.height},1fr)`;
    this.room.innerHTML = Array.from(
      { length: game.room.width * game.room.height },
      (_, i) =>
        `<button class="room-cell" data-cell="${i}" aria-label="${(i % game.room.width) + 1}列${Math.floor(i / game.room.width) + 1}行"></button>`,
    ).join("");
    this.solvable = game.solve() !== null;
    this.reflow();
  }

  pieceRect(index: number): Rect {
    const { game } = this.round;
    const placed = game.placements[index],
      size = game.dimensions(index);
    return {
      x: placed
        ? this.layout.room.x + placed.x * this.layout.cell
        : this.loose[index].x,
      y: placed
        ? this.layout.room.y + placed.y * this.layout.cell
        : this.loose[index].y,
      width: size.width * this.layout.cell,
      height: size.height * this.layout.cell,
    };
  }

  inZone(x: number, y: number) {
    const rect = this.zone.getBoundingClientRect();
    return (
      x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom
    );
  }

  rotationHint(index: number | null, active = false) {
    this.zone.classList.toggle("active", active);
    this.rotationShape.hidden = index === null;
    if (index === null) return;
    const size = this.round.game.dimensions(index),
      unit = Math.min(9, 40 / Math.max(size.width, size.height));
    this.rotationShape.style.width = `${size.height * unit}px`;
    this.rotationShape.style.height = `${size.width * unit}px`;
    this.rotationShape.style.backgroundSize = `${unit}px ${unit}px`;
    this.rotationShape.style.backgroundColor = getComputedStyle(
      this.buttons[index],
    ).getPropertyValue("--piece-color");
  }

  hidePreview() {
    this.preview.hidden = true;
  }

  showPreview(x: number, y: number) {
    const { game } = this.round;
    if (this.selected === null || game.complete) {
      this.hidePreview();
      return;
    }
    const size = game.dimensions(this.selected),
      conflicts = game.conflicts(this.selected, x, y);
    this.preview.hidden = false;
    this.preview.classList.toggle("invalid", conflicts.length > 0);
    this.preview.dataset.valid = String(!conflicts.length);
    this.preview.dataset.x = String(x);
    this.preview.dataset.y = String(y);
    position(this.preview, {
      x: this.layout.room.x + x * this.layout.cell,
      y: this.layout.room.y + y * this.layout.cell,
      width: size.width * this.layout.cell,
      height: size.height * this.layout.cell,
    });
    this.preview.style.gridTemplateColumns = `repeat(${size.width},1fr)`;
    this.preview.innerHTML = Array.from(
      { length: size.width * size.height },
      (_, i) =>
        `<span class="preview-cell ${conflicts.some((c) => c.x === x + (i % size.width) && c.y === y + Math.floor(i / size.width)) ? "conflict" : ""}"></span>`,
    ).join("");
  }

  refresh() {
    this.solvable = this.round.game.solve() !== null;
    this.hover = null;
    this.render();
  }

  render() {
    if (!this.layout) return;
    const { game, level, total } = this.round;
    const { ui, layout } = this;
    ui.status.textContent = `${level + 1} / ${total}部屋 · ${game.placements.filter(Boolean).length} / ${game.room.pieces.length}体`;
    ui.board.dataset.complete = String(game.complete);
    ui.board.dataset.solvable = String(this.solvable);
    this.room.classList.toggle("dead-end", !this.solvable);
    this.warning.textContent = this.solvable ? "" : "配置を見直す";
    ui.focus.hidden(this.zone, game.complete);
    this.clear.hidden = !game.complete;
    position(this.clear, layout.room);
    this.buttons.forEach((button, index) => {
      position(button, this.pieceRect(index));
      button.style.setProperty("--cell", `${layout.cell}px`);
      button.dataset.rotated = String(game.rotations[index]);
      button.dataset.placed = String(!!game.placements[index]);
      button.classList.toggle(
        "selected",
        index === this.selected && !game.complete,
      );
      button.classList.toggle(
        "reconsider",
        !this.solvable && !!game.placements[index],
      );
      button.setAttribute("aria-pressed", String(index === this.selected));
      const size = game.dimensions(index);
      button.setAttribute(
        "aria-label",
        `${index + 1}番のClawd、${size.width}×${size.height}`,
      );
      ui.focus.disabled(button, game.complete);
    });
    this.rotationHint(this.selected);
    if (this.hover && !this.dragging)
      this.showPreview(this.hover.x, this.hover.y);
    else this.hidePreview();
  }

  private constrain(index: number, x: number, y: number) {
    const size = this.round.game.dimensions(index);
    return {
      x: Math.max(
        0,
        Math.min(this.ui.board.clientWidth - size.width * this.layout.cell, x),
      ),
      y: Math.max(
        0,
        Math.min(
          this.ui.board.clientHeight - size.height * this.layout.cell,
          y,
        ),
      ),
    };
  }

  moveLoose(index: number, x: number, y: number) {
    this.loose[index] = this.constrain(index, x, y);
  }

  raisePiece(index: number) {
    this.buttons[index].style.zIndex = String(++this.topLayer);
  }

  dragPiece(index: number, left: number, top: number) {
    const button = this.buttons[index];
    button.classList.add("dragging");
    button.style.left = `${left}px`;
    button.style.top = `${top}px`;
  }

  endDrag(index: number) {
    this.buttons[index].classList.remove("dragging");
  }

  reflow() {
    const { game } = this.round;
    const width = this.ui.board.clientWidth,
      height = this.ui.board.clientHeight;
    if (width < 40 || height < 40) return;
    const previous = this.viewport;
    const packed = arrange(
      width,
      height,
      game.room,
      this.trayOrder.map((i) => game.dimensions(i)),
    );
    const pieces = [...packed.pieces],
      slots = [...packed.slots];
    this.trayOrder.forEach((index, slot) => {
      pieces[index] = packed.pieces[slot];
      slots[index] = packed.slots[slot];
    });
    this.layout = { ...packed, pieces, slots };
    this.viewport = { width, height };
    this.loose = game.room.pieces.map((_, i) =>
      this.loose[i] && previous.width
        ? this.constrain(
            i,
            (this.loose[i].x * width) / previous.width,
            (this.loose[i].y * height) / previous.height,
          )
        : { x: this.layout.pieces[i].x, y: this.layout.pieces[i].y },
    );
    position(this.room, this.layout.room);
    this.render();
  }
}

function position(element: HTMLElement, rect: Rect) {
  element.style.left = `${rect.x}px`;
  element.style.top = `${rect.y}px`;
  element.style.width = `${rect.width}px`;
  element.style.height = `${rect.height}px`;
}
