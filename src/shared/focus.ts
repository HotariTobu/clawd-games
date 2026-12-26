export function gameFocus(board: HTMLElement) {
  function move(target: HTMLElement) {
    target.focus({ preventScroll: true });
  }
  function transition(
    scope: HTMLElement,
    update: () => void,
    destination: HTMLElement = board,
  ) {
    if (scope.contains(document.activeElement)) move(destination);
    update();
  }
  return {
    move,
    transition,
    disabled(
      target: HTMLButtonElement,
      disabled: boolean,
      destination: HTMLElement = board,
    ) {
      if (target.disabled === disabled) return;
      if (disabled)
        transition(
          target,
          () => {
            target.disabled = true;
          },
          destination,
        );
      else target.disabled = false;
    },
    hidden(
      target: HTMLElement,
      hidden: boolean,
      destination: HTMLElement = board,
    ) {
      if (target.hidden === hidden) return;
      if (hidden)
        transition(
          target,
          () => {
            target.hidden = true;
          },
          destination,
        );
      else target.hidden = false;
    },
  };
}
