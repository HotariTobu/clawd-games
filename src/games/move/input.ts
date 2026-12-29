import type { mountGame } from "../../shared/ui";
import type { MoveView } from "./view";
import { dropCell } from "./layout";

type MoveActions = {
  place(x: number, y: number): void;
  rotate(index: number, centerX: number, centerY: number): void;
  remove(index: number, x: number, y: number): void;
};

export function moveInput(
  ui: ReturnType<typeof mountGame>,
  view: MoveView,
  actions: MoveActions,
) {
  const zone = view.zone;
  let suppressClick = false;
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
  function cancel() {
    if (!drag) return;
    const current = drag;
    drag = null;
    view.dragging = false;
    view.endDrag(current.index);
    if (ui.board.hasPointerCapture(current.pointer))
      ui.board.releasePointerCapture(current.pointer);
    view.selected = null;
    view.hover = null;
    view.render();
  }
  ui.board.addEventListener("click", (event) => {
    if (!ui.running || suppressClick || view.round.game.complete) return;
    const target = event.target as HTMLElement;
    const piece = target.closest<HTMLButtonElement>("[data-piece]");
    if (piece) {
      view.selected = Number(piece.dataset.piece);
      view.hover = null;
      view.render();
      return;
    }
    const cell = target.closest<HTMLButtonElement>("[data-cell]");
    if (cell) {
      const index = Number(cell.dataset.cell);
      actions.place(
        index % view.round.game.room.width,
        Math.floor(index / view.round.game.room.width),
      );
    } else {
      view.selected = null;
      view.hover = null;
      view.render();
    }
  });
  ui.board.addEventListener("pointerdown", (event) => {
    if (!ui.running || event.button !== 0 || view.round.game.complete || drag)
      return;
    const piece = (event.target as HTMLElement).closest<HTMLButtonElement>(
      "[data-piece]",
    );
    if (!piece) return;
    const rect = piece.getBoundingClientRect(),
      board = ui.board.getBoundingClientRect();
    view.selected = Number(piece.dataset.piece);
    view.raisePiece(view.selected);
    drag = {
      index: view.selected,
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
    view.dragging = true;
    ui.board.setPointerCapture(event.pointerId);
    view.hover = null;
    view.render();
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
      view.dragPiece(drag.index, drag.left, drag.top);
      const cell = dropCell(
        { x: event.clientX - board.left, y: event.clientY - board.top },
        { x: drag.grabX, y: drag.grabY },
        view.layout.room,
        view.layout.cell,
      );
      drag.x = cell.x;
      drag.y = cell.y;
      const size = view.round.game.dimensions(drag.index);
      drag.outside =
        drag.left + size.width * view.layout.cell <= view.layout.room.x ||
        drag.left >= view.layout.room.x + view.layout.room.width ||
        drag.top + size.height * view.layout.cell <= view.layout.room.y ||
        drag.top >= view.layout.room.y + view.layout.room.height;
      const rotating = view.inZone(event.clientX, event.clientY);
      view.rotationHint(drag.index, rotating);
      if (drag.outside || rotating) view.hidePreview();
      else view.showPreview(cell.x, cell.y);
    } else if (!drag && view.selected !== null && !view.round.game.complete) {
      const x = Math.floor(
        (event.clientX - board.left - view.layout.room.x) / view.layout.cell,
      );
      const y = Math.floor(
        (event.clientY - board.top - view.layout.room.y) / view.layout.cell,
      );
      if (
        x >= 0 &&
        y >= 0 &&
        x < view.round.game.room.width &&
        y < view.round.game.room.height
      ) {
        view.hover = { x, y };
        view.showPreview(x, y);
      } else {
        view.hover = null;
        view.hidePreview();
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
  ui.board.addEventListener("pointerup", (event) => {
    if (!drag || event.pointerId !== drag.pointer) return;
    const current = drag;
    drag = null;
    view.dragging = false;
    if (ui.board.hasPointerCapture(event.pointerId))
      ui.board.releasePointerCapture(event.pointerId);
    view.endDrag(current.index);
    if (!current.moved) {
      view.render();
      return;
    }
    suppressClick = true;
    ui.after(0, () => (suppressClick = false));
    if (view.inZone(event.clientX, event.clientY)) {
      const board = ui.board.getBoundingClientRect();
      actions.rotate(
        current.index,
        event.clientX - board.left,
        event.clientY - board.top,
      );
    } else if (current.outside) {
      actions.remove(current.index, current.left, current.top);
    } else if (view.round.game.canPlace(current.index, current.x, current.y))
      actions.place(current.x, current.y);
    else {
      view.render();
      view.showPreview(current.x, current.y);
    }
  });
  ui.board.addEventListener("pointercancel", cancel);
  ui.board.addEventListener("lostpointercapture", (event) => {
    if (drag?.pointer === event.pointerId) cancel();
  });
  ui.board.addEventListener("pointerleave", () => {
    if (!drag) {
      view.hover = null;
      view.hidePreview();
    }
  });
  window.addEventListener("blur", cancel);
  zone.addEventListener("keydown", (event) => {
    if (
      ui.running &&
      (event.key === "Enter" || event.key === " ") &&
      view.selected !== null &&
      !drag &&
      !view.round.game.complete
    ) {
      event.preventDefault();
      const rect = view.pieceRect(view.selected);
      actions.rotate(
        view.selected,
        rect.x + rect.width / 2,
        rect.y + rect.height / 2,
      );
    }
  });
  new ResizeObserver(() => {
    cancel();
    view.hover = null;
    view.reflow();
  }).observe(ui.board);
  return {
    cancel,
    reset() {
      suppressClick = false;
      cancel();
    },
  };
}
