import { StrokeGesture } from "./gesture";
type Point = { x: number; y: number };
type Contact = Point & {
  start: Point;
  previous: Point;
  time: number;
  previousTime: number;
  distance: number;
  lower: boolean;
  gesture: StrokeGesture;
};
export type PetActions = {
  now(): number;
  notice(): void;
  stroke(gentle: boolean): void;
  tap(): void;
  lift(): void;
  cradle(): void;
  move(dx: number, dy: number): void;
  release(gentle: boolean): void;
  cancel(): void;
};

export function bindTouch(friend: HTMLButtonElement, actions: PetActions) {
  const contacts = new Map<number, Contact>();
  let holding: "pinch" | "cradle" | null = null;
  let holdTimer: ReturnType<typeof setTimeout> | undefined;
  let liftingOrigin: Point | undefined;
  let lastSpeed = 0;
  let lastStroke = -Infinity;
  let keyboardHold = false;
  function clearHold() {
    clearTimeout(holdTimer);
    holdTimer = undefined;
  }
  function stroke(gentle: boolean) {
    const now = actions.now();
    if (now - lastStroke >= 280) {
      lastStroke = now;
      actions.stroke(gentle);
    }
  }
  function clear() {
    clearHold();
    contacts.clear();
    holding = null;
    liftingOrigin = undefined;
    lastSpeed = 0;
    lastStroke = -Infinity;
    keyboardHold = false;
  }
  friend.addEventListener("pointerdown", (event) => {
    if (event.button !== 0 || keyboardHold) return;
    event.preventDefault();
    const rect = friend.getBoundingClientRect(),
      now = actions.now();
    const point = { x: event.clientX, y: event.clientY };
    contacts.set(event.pointerId, {
      ...point,
      start: point,
      previous: point,
      time: now,
      previousTime: now,
      distance: 0,
      lower: event.clientY > rect.top + rect.height * 0.68,
      gesture: new StrokeGesture(
        point,
        now,
        Math.max(14, Math.min(32, rect.width * 0.1)),
      ),
    });
    friend.setPointerCapture(event.pointerId);
    actions.notice();
    clearHold();
    lastSpeed = 0;
    if (contacts.size === 2 && !holding) {
      holding = "cradle";
      actions.cradle();
      return;
    }
    if (contacts.size > 1 || holding) return;
    holdTimer = setTimeout(() => {
      const contact = contacts.get(event.pointerId);
      if (!contact || contact.distance > 12) return;
      holding = contact.lower ? "cradle" : "pinch";
      liftingOrigin = { x: contact.x, y: contact.y };
      if (holding === "cradle") actions.cradle();
      else actions.lift();
    }, 450);
  });
  friend.addEventListener("pointermove", (event) => {
    const now = actions.now(),
      point = { x: event.clientX, y: event.clientY };
    const contact = contacts.get(event.pointerId);
    if (contact) {
      const distance = Math.hypot(
        point.x - contact.previous.x,
        point.y - contact.previous.y,
      );
      const dt = Math.max(8, now - contact.previousTime);
      lastSpeed = distance / dt;
      contact.x = point.x;
      contact.y = point.y;
      contact.distance += distance;
      contact.previous = point;
      contact.previousTime = now;
      if (holding === "pinch" && liftingOrigin)
        actions.move(point.x - liftingOrigin.x, point.y - liftingOrigin.y);
      else if (!holding && contact.distance > 12) {
        clearHold();
        const rect = friend.getBoundingClientRect();
        const inside =
          point.x >= rect.left &&
          point.x <= rect.right &&
          point.y >= rect.top &&
          point.y <= rect.bottom;
        if (inside) {
          const gentle = contact.gesture.move(point, now);
          if (gentle !== undefined) stroke(gentle);
        } else
          contact.gesture = new StrokeGesture(
            point,
            now,
            Math.max(14, Math.min(32, rect.width * 0.1)),
          );
      }
    }
  });
  friend.addEventListener("pointerenter", () => {
    if (!contacts.size) actions.notice();
  });
  friend.addEventListener("pointerup", (event) => {
    const contact = contacts.get(event.pointerId);
    if (!contact) return;
    clearHold();
    contacts.delete(event.pointerId);
    if (holding && contacts.size === 0) {
      actions.release(
        lastSpeed < 1.2 || actions.now() - contact.previousTime > 180,
      );
      holding = null;
      liftingOrigin = undefined;
    } else if (
      !holding &&
      contact.distance < 12 &&
      actions.now() - contact.time < 450
    )
      actions.tap();
    if (friend.hasPointerCapture(event.pointerId))
      friend.releasePointerCapture(event.pointerId);
  });
  function cancel() {
    const active = contacts.size > 0 || holding || keyboardHold;
    clear();
    if (active) actions.cancel();
  }
  friend.addEventListener("pointercancel", cancel);
  friend.addEventListener("lostpointercapture", (event) => {
    if (contacts.has(event.pointerId)) cancel();
  });
  friend.addEventListener("keydown", (event) => {
    if (event.repeat) return;
    if (event.key.startsWith("Arrow")) {
      event.preventDefault();
      stroke(true);
    } else if (event.code === "Space") {
      event.preventDefault();
      if (!contacts.size) {
        keyboardHold = true;
        actions.cradle();
      }
    }
  });
  friend.addEventListener("keyup", (event) => {
    if (event.code === "Space") {
      event.preventDefault();
      if (keyboardHold) {
        keyboardHold = false;
        actions.release(true);
      }
    }
  });
  friend.addEventListener("click", (event) => {
    if (event.detail === 0 && !keyboardHold) actions.tap();
  });
  friend.addEventListener("blur", cancel);
  friend.addEventListener("contextmenu", (event) => event.preventDefault());
  window.addEventListener("blur", cancel);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) cancel();
  });
  return { reset: cancel };
}
